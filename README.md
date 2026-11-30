# jake-smith-technical-task
Technical task for Answer Digital

# Prerequisites

To install this project, run:
```
npm install
```

To run the tests in Cypress UI Mode:
```
npm run cypress:open
```

To run the tests in CLI/ headless mode:
```
npm run cypress:run
```
These two scripts can be found in the package.json file.

# Handling The Queue and Random Seat Availability
## Queue
To handle the queue, I have utilised the cy.intercept functionality. This allows the test to keep checking the 'queue/*/tick' endpoint and break out once the user is out of the queue. To check this, the URL must not include the term 'queue' anymore.
``` javascript
const pollQueue = () => {
    cy.url().then((url) => {
        if(url.includes('queue')) {
            cy.wait('@queueTick').then(pollQueue);
        }
        return;
    });
};

// Code inside the test showing how the intercept is triggered
cy.intercept({
    method: 'GET',
    pathname: '/queue/*/tick',
    query: {
        start: /^\d+$/,
        pos: /^\d+$/,
    },
}).as('queueTick');

// Poll the queue until we're not in it anymore
cy.wait('@queueTick').then(pollQueue);
```
By writing the functionality this way, it means there are no hardcoded waits or timeouts in the script, allowing the test to be able to handle any queue length.

## Random Seat Availability
To make sure that a random seat is selected, I have a selector which is used for any available seats. 
``` javascript
const AVAILABLE_SEAT = 'input[type="radio"]:not(:disabled):not([aria-disabled="true"])';
```
Once we know what an available seat, is we can find all the radio buttons that are available and then pick a random number in the range. When a random number has been picked, the radio button is clicked and the seat has been selected.

``` javascript
cy.get(AVAILABLE_SEAT).then(($seats) => {
    const pick = Cypress._.random(0, $seats.length - 1); // random choice among free seats
    // force: custom-styled radios are often visually hidden behind a label/svg
    cy.wrap($seats[pick]).check({ force: true }).should('be.checked');
});
```
# Assumptions, Limitations and Future Improvements

The current E2E test assumes that the user journey works as intended and is a 'happy path' test. It assumes the data for the concerts, seats and the booking reference is all correct and generates properly. The main limitation to this is that the seats are completely random and don't match a 'true' seat booking system that will have genuine seat availability. This could cause issues when verifying that you can choose the same seat twice, one time it's available, the next time it isn't.

There are many different things I would do to improve my test/ tests with more time. The details form would require a check to make sure the data inputs are verified correctly. I would include a test that verifies that a seat has been chosen and the user can't progress until a seat has been selected. Also, I'd have a test that shows the correct details when no seats are available to the user, maybe the concert shows as 'sold out' on the main page? It would also be interesting to see what happens if you're in a queue where the amount of people in the queue exceeds the number of seats available. A test to verify that a concert has sold out whilst in the queue would be useful.

I'd improve the overall framework/ codebase by splitting out the helper functions into seperate files for reusability. Also, the user details would be better stored as a fixture to be reused across multiple tests.  


# AI Usage
Using Claude, I gave it the role o a senior test engineer and to generate an e2e test built in Cypress and Javascript using the 'journey to automate' in the brief. I provided Claude with the base URL and to make sure selectors are robust and the queue is handled correctly. The main goal for this usage was to get the overall test written out quickly without spending time on scaffolding the test. Claude gave me a fully working test along with config to add to my cypress.config.js file. This was very useful as this config doesn't get generated when installing/ starting Cypress.

I decided to change the queue functionality that Claude suggested. The queue length is random and what it gave me had a QUEUE_TIMEOUT variable set to 45_000. I wanted to utilise cy.intercept for the queue wait as there is a URL we can intercept and dynamically wait on. This means there are no hard coded waits in the code and the length of the queue can be as long as it needs to be.

I completely rewrote the queue functionality and added in a few extra assertions to truly make sure we're on the correct page with the correct content at the right time. I was happy with the helper functions that Claude provided me