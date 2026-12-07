// Sammelwohnungen layer (Dec 2026): a Layers switch for houses where Jews
// were forced into shared flats before deportation, each with its sources.

describe('Sammelwohnungen layer', () => {
  beforeEach(() => {
    cy.viewport(1280, 800);
    cy.clearLocalStorage();
    cy.visitApp();
  });

  it('is off by default, turns on with its pins and off again', () => {
    cy.get('#layersFab').click();
    cy.get('#setSwohn').should('not.be.checked');
    cy.get('#setSwohn').check({force: true});
    cy.window().its('localStorage').invoke('getItem', 'lehmann.showSwohn').should('eq', '1');
    cy.window({timeout: 20000}).should((win) => {
      expect(win.eval("map.getLayoutProperty('ovl-swohn', 'visibility')")).to.eq('visible');
      expect(win.eval("map.getLayoutProperty('ovl-swohn-cluster', 'visibility')")).to.eq('visible');
      expect(win.eval("map.getSource('ov-swohn')._data.features.length")).to.be.at.least(20);
    });
    cy.get('#setSwohn').uncheck({force: true});
    cy.window().should((win) => {
      expect(win.eval("map.getLayoutProperty('ovl-swohn', 'visibility')")).to.eq('none');
      expect(win.localStorage.getItem('lehmann.showSwohn')).to.eq('0');
    });
  });

  it('shows a house with its notes and sources in the popup', () => {
    cy.get('#layersFab').click();
    cy.get('#setSwohn').check({force: true});
    cy.window({timeout: 20000}).should((win) => {
      expect(win.eval("!!(map.getSource('ov-swohn') && map.getSource('ov-swohn')._data.features)")).to.eq(true);
    });
    cy.window().then((win) => {
      win.eval("openOverlayPopup('swohn', map.getSource('ov-swohn')._data.features.find(f => f.properties.name === 'Haidgasse 12'))");
    });
    cy.get('.mapboxgl-popup .pp-name').should('contain', 'Haidgasse 12');
    cy.get('.mapboxgl-popup .pp-swnotes li').should('have.length', 2);
    cy.get('.mapboxgl-popup .pp-swnotes a').should('have.attr', 'href').and('match', /geschichtewiki\.wien\.gv\.at/);
    cy.get('.mapboxgl-popup .pp-swcite').should('contain', 'Raggam-Blesch');
  });
});
