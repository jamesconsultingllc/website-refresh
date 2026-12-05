Feature: Accessibility (axe-core)

  Automated accessibility scans on key pages. The site must surface no WCAG 2 A
  or AA violations as detected by axe-core in a real browser.

  Rule: Home page is free of axe-core violations

    Scenario: Home page passes axe-core scan (WCAG 2 A + AA)
      Given the home page is loaded
      Then the page has no axe-core violations at WCAG 2 A and AA

  Rule: Contact form (open state) is free of axe-core violations

    Scenario: Contact form passes axe-core scan
      Given the home page is loaded
      And the contact form is in view
      Then the page has no axe-core violations at WCAG 2 A and AA

  Rule: Content reflows on narrow screens without horizontal scrolling (WCAG 1.4.10)

    Scenario Outline: Home page fits a <width>px-wide viewport
      Given the viewport is <width> CSS pixels wide
      And the home page is loaded
      Then the page does not scroll horizontally

      Examples:
        | width |
        | 320   |
        | 390   |
