// Today's address, then (Dec 2026, experimental).

describe("Today's address, then", () => {
  beforeEach(() => {
    cy.viewport(1280, 800);
    cy.clearLocalStorage();
  });

  it('finds an address today and opens the story of that house', () => {
    cy.visitApp('/?exp=1');
    cy.get('#layersFab').click();
    cy.get('#expRows #setToday').should('exist');
    cy.get('#todayBar').should('not.be.visible');
    cy.get('#setToday').check({force: true});
    cy.get('#layersFab').click();
    cy.get('#todayBar').should('be.visible');
    cy.get('#tdInput').type('Haidgasse 12');
    cy.get('#tdList .td-hit', {timeout: 30000}).first().should('contain', 'Haidgasse 12').click();
    cy.get('.hs', {timeout: 30000}).should('contain', 'Haidgasse 12');
  });

  it('finds a street the Nazis renamed under its name today', () => {
    cy.visitApp('/?exp=1', win => win.localStorage.setItem('lehmann.showToday', '1'));
    cy.get('#todayBar').should('be.visible');
    cy.get('#tdInput').type('Althanplatz');
    cy.get('#tdList .td-hit', {timeout: 30000}).first()
      .should('contain', 'Julius-Tandler-Platz').and('contain', 'Althanplatz');
    cy.get('#tdClose').click();
    cy.get('#todayBar').should('not.be.visible');
  });
});
