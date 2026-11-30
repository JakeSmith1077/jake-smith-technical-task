/// <reference types="cypress" />

// ---------- helpers: one place to adjust selectors ----------

/** Find a form control by its visible label text (works for `for=`/`id`, wrapping labels, or aria-label). */
const fieldByLabel = (labelRegex) =>
  cy.get('body').then(($body) => {
    const $label = $body
      .find('label')
      .filter((_, el) => labelRegex.test(el.textContent || ''))
      .first();

    if ($label.length) {
      const forId = $label.attr('for');
      if (forId) return cy.get(`[id="${forId}"]`);
      return cy.wrap($label).find('input, textarea');
    }
    // Fallback: aria-label / placeholder
    return cy
      .get('input, textarea')
      .filter((_, el) =>
        labelRegex.test(el.getAttribute('aria-label') || el.getAttribute('placeholder') || '')
      )
      .first();
  });

const clickButton = (nameRegex) =>
  cy
    .contains('button, [role="button"], a', nameRegex)
    .should('be.visible')
    .and('not.be.disabled')
    .click();

// Poll queue functionality. Check the URL for if we're in the queue. If so, intercept queueTick until we're not.
const pollQueue = () => {
    cy.url().then((url) => {
        if(url.includes('queue')) {
            cy.wait('@queueTick').then(pollQueue);
        }
        return;
    });
};

// Seats are radios; taken ones are `disabled`.
const AVAILABLE_SEAT = 'input[type="radio"]:not(:disabled):not([aria-disabled="true"])';
const inQueueMessage = "You're in the queue";

describe('Bob Tickets – end-to-end booking journey', () => {
  it('books a seat through the queue and reads back the booking reference', () => {
    const person = {
      name: 'Test Automation',
      email: `qa+${Date.now()}@example.com`,
      phone: '07700900123',
    };

    // 1. Pick a concert --------------------------------------------------
    cy.visit('/');
    cy.contains('h1, h2', /pick a concert/i).should('be.visible');

    cy.contains('a, button', /get tickets/i)
      .first()
      .should('be.visible')
      .click();

    // 2. Queue -----------------------------------------------------------

    // Poll queue intercept check
    cy.intercept({
        method: 'GET',
        pathname: '/queue/*/tick',
        query: {
            start: /^\d+$/,
            pos: /^\d+$/,
        },
    }).as('queueTick');

    // Check the url to see if we're in the queue
    cy.location('pathname').should('include', '/queue/');
    // Make sure the queue message is present
    cy.contains(inQueueMessage).should('be.visible');
    // Poll the queue until we're not in it anymore
    cy.wait('@queueTick').then(pollQueue);
    // Once out of the queue, available seats should be present
    cy.get(AVAILABLE_SEAT).should('have.length.greaterThan', 0);

    // 3. Pick a seat -----------------------------------------------------
    // Availability is random per load: discover an enabled seat rather than naming one.
    cy.get(AVAILABLE_SEAT).then(($seats) => {
      const pick = Cypress._.random(0, $seats.length - 1); // random choice among free seats
      // force: custom-styled radios are often visually hidden behind a label/svg
      cy.wrap($seats[pick]).check({ force: true }).should('be.checked');
    });

    clickButton(/^\s*continue\s*$/i);

    // 4. Your details ----------------------------------------------------
    cy.contains(/your details|details/i).should('be.visible');

    fieldByLabel(/full name/i).should('be.visible').clear().type(person.name);
    fieldByLabel(/e-?mail/i).should('be.visible').clear().type(person.email);
    fieldByLabel(/phone/i).should('be.visible').clear().type(person.phone); // optional field

    clickButton(/book ticket/i);

    // 5. Confirmation ----------------------------------------------------
    cy.contains("You're going!").should('be.visible');

    // Capture the Reference value. innerText keeps the label and value on separate
    // lines/whitespace even if they live in sibling elements (dt/dd, spans, etc).
    cy.get('body')
      .invoke('prop', 'innerText')
      .then((text) => {
        const match = text.match(/reference\s*:?\s*([A-Z0-9][A-Z0-9-]{3,})/i);
        expect(match, 'booking reference found on confirmation screen').to.not.be.null;

        const reference = match[1];
        expect(reference).to.have.length.greaterThan(3);
        // Make sure stat-value class genuinely contains the booking refere
        cy.get('.stat-value').should('contain.text', reference).should('be.visible');

        cy.log(`Booking reference: ${reference}`);
        cy.task('log', `Booking reference: ${reference}`, { log: false });
        cy.writeFile('cypress/artifacts/booking-reference.txt', reference);
      });
  });
});