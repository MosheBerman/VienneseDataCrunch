// Path to deportation (Dec 2026, experimental).

describe('Path to deportation', () => {
  beforeEach(() => {
    cy.viewport(1280, 800);
    cy.clearLocalStorage();
  });

  it('lives in the Experimental section and is off by default', () => {
    cy.visitApp('/?exp=1');
    cy.get('#layersFab').click();
    cy.get('#expRows #setPath').should('exist').and('not.be.checked');
    cy.window().then(win => expect(win.eval('pdWanted()')).to.eq(false));
  });

  it('ends Follow this person with the path for a possible transport match', () => {
    cy.visitApp('/?exp=1');
    cy.get('#layersFab').click();
    cy.get('#setPath').check({force: true});
    cy.get('#layersFab').click();
    cy.window().then(win => { win.eval(`startFollow('1938', 66882)`); });
    cy.get('#followPanel .pd', {timeout: 60000}).should('contain', 'Sternwartestraße 6')
      .and('contain', 'Aspangbahnhof').and('contain', 'Opole').and('contain', 'not reviewed');
    cy.get('#followPanel .pd-steps li').should('have.length', 4);
    cy.get('#followPanel .pd-map').click();
    cy.window().should(win => { expect(win.eval(`!!map.getSource('pd-path')`)).to.eq(true); });
    cy.window().then(win => { win.eval('fwClose()'); });
    cy.window().should(win => { expect(win.eval(`!!map.getSource('pd-path')`)).to.eq(false); });
  });
});
