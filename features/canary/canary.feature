@canary
Feature: Live HubSpot canary
  As a site operator
  I want a real browser to submit the Contact form against the deployed site
  So that I can verify production works end-to-end, including the HubSpot round-trip

  Scenario: Submitting the Contact form creates and persists a HubSpot contact
    Given I am on the deployed home page with the Contact section rendered
    When I fill in the Contact form with synthetic canary data
    And I press the Send message button
    Then the form shows a success confirmation
    And the lead API response contains a HubSpot contact id
    And the contact exists in HubSpot with the canary email
