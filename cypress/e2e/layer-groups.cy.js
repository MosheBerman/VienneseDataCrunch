// Layer picker sections (Dec 2026): collapsible groups with a count of the
// layers turned on, remembered across visits.

describe('Layer picker sections', () => {
  beforeEach(() => {
    cy.viewport(1280, 800);
    cy.clearLocalStorage();
  });

  it('groups the layers and counts the ones turned on', () => {
    cy.visitApp();
    cy.get('#layersFab').click();
    cy.get('#layersPanel .lyrGroup[data-group="nazi"] #setSites').should('exist');
    cy.get('#layersPanel .lyrGroup[data-group="transports"] #tlRows').should('exist');
    cy.get('#layersPanel .lyrGroup[data-group="map"] #setDistricts').should('exist');
    cy.get('.lyrGroup[data-group="map"] .grpOn').should('have.text', '');
    cy.get('#setDistricts').check({force: true});
    cy.get('.lyrGroup[data-group="map"] .grpOn').should('have.text', '1 on');
    cy.get('#setDistricts').uncheck({force: true});
    cy.get('.lyrGroup[data-group="map"] .grpOn').should('have.text', '');
  });

  it('closes a section and remembers it on the next visit', () => {
    cy.visitApp();
    cy.get('#layersFab').click();
    cy.get('.lyrGroup[data-group="nazi"] > summary').click();
    cy.get('.lyrGroup[data-group="nazi"]').should('not.have.attr', 'open');
    cy.get('#setSites').should('not.be.visible');
    cy.window().its('localStorage').invoke('getItem', 'lehmann.layerGroups').should('contain', '"nazi":false');
    cy.visitApp();
    cy.get('#layersFab').click();
    cy.get('.lyrGroup[data-group="nazi"]').should('not.have.attr', 'open');
    cy.get('.lyrGroup[data-group="transports"]').should('have.attr', 'open');
  });
});
