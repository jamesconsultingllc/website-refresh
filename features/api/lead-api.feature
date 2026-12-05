Feature: Lead capture API
  As the marketing site owner
  I want every public form submission to land in HubSpot CRM
  So that real prospects are captured without leaking secrets, PII, or admin power to the open internet

  Rule: The endpoint is hardened against trivial attacks

    Scenario: Successful submissions still carry the same security headers as errors
      Given HubSpot is configured and will accept the contact with id "111"
      When a visitor submits a valid lead
      Then the response status is 200
      And the response sets the hardened security headers

    Scenario: An attacker tries to inject privileged HubSpot fields
      Given HubSpot is configured and will accept the contact with id "111"
      When a visitor submits a lead enriched with hostile extra fields
      Then the body forwarded to HubSpot only contains the allow-listed properties
      And the forwarded body must not contain any hostile fields

  Rule: Real prospects are captured exactly once

    Scenario: A new prospect with a corporate email is captured (HubSpot auto-creates and associates the company)
      Given HubSpot is configured and will accept the contact with id "111"
      When a visitor submits a valid lead with a corporate email and company name
      Then the response status is 200
      And the JSON body is exactly an ok acknowledgement
      And the API never calls any HubSpot /companies or /associations endpoints

    Scenario: A returning prospect gets the same response as a new one, so the API can't be used to check who is in the CRM
      Given HubSpot is configured and will reject the contact as a duplicate of id "555"
      When a visitor re-submits the same lead
      Then the response status is 200
      And the JSON body is exactly an ok acknowledgement
      And the response body must not contain the existing contact id "555"
      And the existing contact is not modified

  Rule: Failures degrade gracefully without leaking PII

    Scenario: HubSpot errors don't leak upstream payloads to the browser
      Given HubSpot is configured and will fail with 500 echoing the visitor's email
      When a visitor submits a valid lead
      Then the response status is 502
      And the response body must not contain the visitor's email address

    Scenario: A misconfigured server fails closed with a generic message
      Given the HubSpot token secret is missing
      When a visitor submits a valid lead
      Then the response status is 500
      And the JSON error message is "server_misconfigured"
      And no outbound HubSpot call is made

  Rule: E2E test-mode short-circuits HubSpot without polluting the CRM

    Scenario: A request carrying the matching X-Test-Mode header skips HubSpot entirely
      Given the server is configured with an E2E test-mode token
      When a visitor submits a valid lead with the matching X-Test-Mode header
      Then the response status is 200
      And the JSON body reports testMode as true
      And no outbound HubSpot call is made

    Scenario: A request with a wrong X-Test-Mode token is rejected
      Given the server is configured with an E2E test-mode token
      When a visitor submits a valid lead with a non-matching X-Test-Mode header
      Then the response status is 403
      And the JSON body reports the error as "test_mode_rejected"
      And no outbound HubSpot call is made

    Scenario: When no E2E test-mode token is configured any X-Test-Mode header is rejected
      Given the server has no E2E test-mode token configured
      When a visitor submits a valid lead with any X-Test-Mode header
      Then the response status is 403
      And the JSON body reports the error as "test_mode_rejected"
      And no outbound HubSpot call is made

    Scenario: A blank X-Test-Mode header is rejected
      Given the server is configured with an E2E test-mode token
      When a visitor submits a valid lead with a blank X-Test-Mode header
      Then the response status is 403
      And the JSON body reports the error as "test_mode_rejected"
      And no outbound HubSpot call is made

    Scenario: Test-mode submissions still enforce input validation
      Given the server is configured with an E2E test-mode token
      When a visitor submits an invalid lead with the matching X-Test-Mode header
      Then the response status is 400
      And no outbound HubSpot call is made

    Scenario: Test-mode does NOT bypass missing HubSpot token (fail closed)
      Given the server is configured with an E2E test-mode token but no HubSpot token
      When a visitor submits a valid lead with the matching X-Test-Mode header
      Then the response status is 500
      And the JSON body reports the error as "server_misconfigured"
      And no outbound HubSpot call is made

    Scenario: Whitespace-padded tokens still match via defensive trim on both sides
      Given the server is configured with an E2E test-mode token surrounded by whitespace
      When a visitor submits a valid lead with the matching X-Test-Mode header surrounded by whitespace
      Then the response status is 200
      And the JSON body reports testMode as true
      And no outbound HubSpot call is made

  Rule: Abuse is refused before it reaches HubSpot

    Scenario: Another website can't submit the form for its visitors
      Given HubSpot is configured
      When a lead is posted from the origin "https://evil.test"
      Then the response status is 403
      And the JSON body reports the error as "forbidden_origin"
      And no outbound HubSpot call is made

    Scenario: A plain-text form post can't sneak past the CORS preflight
      Given HubSpot is configured
      When a lead is posted as "text/plain"
      Then the response status is 415
      And the JSON body reports the error as "unsupported_media_type"
      And no outbound HubSpot call is made

    Scenario: An oversized body is refused
      Given HubSpot is configured
      When a lead larger than 16 KB is posted
      Then the response status is 413
      And the JSON body reports the error as "payload_too_large"
      And no outbound HubSpot call is made

    Scenario: With Turnstile on, a submission without a passed challenge is refused
      Given HubSpot and Turnstile are configured
      When a visitor submits a valid lead without a Turnstile token
      Then the response status is 403
      And the JSON body reports the error as "captcha_failed"
      And no outbound HubSpot call is made

    Scenario: With Turnstile on, a verified visitor is captured
      Given HubSpot and Turnstile are configured
      And Turnstile will accept the token and HubSpot will accept the contact
      When a visitor submits a valid lead with a Turnstile token
      Then the response status is 200
      And the token was checked with Cloudflare before HubSpot was called
