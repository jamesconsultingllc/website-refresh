Feature: Contact form
  As a prospect on the James Consulting marketing site
  I want clear feedback when I send a message via the Contact section
  So that I know whether my note was delivered and what to do if it failed

  Rule: The form refuses to submit invalid data

    Scenario: Submitting an empty form surfaces accessible per-field errors
      Given I am on the home page with the Contact section rendered
      When I press the Send message button without filling anything in
      Then no network request is made
      And every required field is marked aria-invalid

    Scenario: Submitting a malformed email blocks the request and explains why
      Given I am on the home page with the Contact section rendered
      And I have entered my first and last name
      And I have entered a malformed email
      When I press the Send message button
      Then no network request is made
      And the email field is marked aria-invalid
      And the email field's described-by error reads "Enter a valid email"

  Rule: Valid submissions reach the lead endpoint and confirm success

    Scenario: A complete, valid submission is POSTed to /api/lead as JSON
      Given I am on the home page with the Contact section rendered
      And the lead endpoint will return ok
      And I have filled in the form with valid data
      When I press the Send message button
      Then exactly one POST is sent to "/api/lead"
      And the request Content-Type is "application/json"
      And the lead API response confirms a successful submission
      And the form shows a success confirmation

  Rule: Failures explain themselves with a destructive toast pointing at support email

    @local-only
    Scenario: A network failure shows a destructive toast
      Given I am on the home page with the Contact section rendered
      And the lead endpoint cannot be reached
      And I have filled in the form with valid data
      When I press the Send message button
      Then a destructive toast mentions "support@jamesconsulting.biz"

    @local-only
    Scenario: A 5xx response shows the same destructive toast
      Given I am on the home page with the Contact section rendered
      And the lead endpoint returns HTTP 500
      And I have filled in the form with valid data
      When I press the Send message button
      Then a destructive toast mentions "support@jamesconsulting.biz"
