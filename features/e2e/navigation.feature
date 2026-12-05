Feature: Site navigation on small screens

  Visitors on phones need the same section links and "Get a quote" call to
  action as desktop visitors (issue #95).

  Rule: Phones get a working menu

    Scenario: The mobile menu opens, navigates and closes
      Given the viewport is 390 CSS pixels wide
      And the home page is loaded
      Then the desktop navigation links are hidden
      When the visitor opens the menu
      Then the menu shows the section links and the Get a quote button
      When the visitor chooses "Testimonials" from the menu
      Then the menu is closed
      And the Testimonials section is in view

    Scenario: Escape closes the mobile menu
      Given the viewport is 390 CSS pixels wide
      And the home page is loaded
      When the visitor opens the menu
      And the visitor presses Escape
      Then the menu is closed
      And focus is on the menu button

    Scenario: The open mobile menu has no axe-core violations
      Given the viewport is 390 CSS pixels wide
      And the home page is loaded
      When the visitor opens the menu
      Then the page has no axe-core violations at WCAG 2 A and AA

    Scenario: The Get a quote button stays reachable on a short landscape screen
      Given the viewport is 667 by 280 CSS pixels
      And the home page is loaded
      When the visitor opens the menu
      Then the Get a quote button in the menu can be scrolled into view and is at least 44 pixels tall

  Rule: Desktops keep the inline navigation

    Scenario: No menu button on wide screens
      Given the viewport is 1280 CSS pixels wide
      And the home page is loaded
      Then there is no menu button
