// District border layer (Dec 2026): a Layers switch that draws the
// district outlines of the book's year (21 districts for 1938, Greater
// Vienna's numbering from 1939) and follows the year picker.

describe('district borders layer', () => {
  beforeEach(() => {
    cy.viewport(1280, 800);
    cy.clearLocalStorage();
    cy.visitApp();
  });

  const polygons = (win) => win.eval(
    "map.getSource('districts')._data.features.filter(f => f.geometry.type !== 'Point').length");

  it('turns on with the 1938 districts and off again', () => {
    cy.get('#layersFab').click();
    cy.get('#setDistricts').check({force: true});
    cy.window().its('localStorage').invoke('getItem', 'lehmann.showDistricts').should('eq', '1');
    cy.window().should((win) => {
      expect(win.eval("map.getLayoutProperty('districts-line', 'visibility')")).to.eq('visible');
      expect(polygons(win)).to.eq(21);
    });
    cy.get('#setDistricts').uncheck({force: true});
    cy.window().should((win) => {
      expect(win.eval("map.getLayoutProperty('districts-line', 'visibility')")).to.eq('none');
      expect(win.localStorage.getItem('lehmann.showDistricts')).to.eq('0');
    });
  });

  it('switches to the Greater Vienna numbering for the 1939 book', () => {
    cy.get('#layersFab').click();
    cy.get('#setDistricts').check({force: true});
    cy.window().should((win) => expect(polygons(win)).to.eq(21));
    cy.get('#yrPick').select('1939', {force: true});
    cy.window({timeout: 30000}).should((win) => {
      expect(polygons(win)).to.eq(22);
      const names = win.eval("map.getSource('districts')._data.features.map(f => f.properties.name)");
      expect(names).to.include('Penzing');
    });
  });
});
