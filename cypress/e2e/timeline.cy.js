// Deportations over time (Dec 2026, experimental): a slider steps through
// the transport lists in date order.

describe('Deportations over time', () => {
  beforeEach(() => {
    cy.viewport(1280, 800);
    cy.clearLocalStorage();
  });

  it('lives in the Experimental section and steps through the transports', () => {
    cy.visitApp('/?exp=1');
    cy.get('#layersFab').click();
    cy.get('#expRows #setTime').should('exist');
    cy.get('#expRows .expBadge').should('exist');
    cy.get('#timeBar').should('not.be.visible');
    cy.get('#setTime').check({force: true});
    cy.get('#timeBar', {timeout: 30000}).should('be.visible');
    cy.get('#timeBar .ts-name').should('contain', 'Transport 1');
    cy.get('#timeBar .ts-sub').should('contain', 'people on the list');
    cy.window().then(win => {
      expect(win.eval(`map.getLayoutProperty('ts-now', 'visibility')`)).to.eq('visible');
      expect(win.eval(`map.getSource('ts')._data.features.length`)).to.be.greaterThan(0);
    });
    cy.get('#tsRange').invoke('attr', 'max').then(max => {
      expect(+max).to.be.at.least(1);
      cy.get('#tsRange').invoke('val', max).trigger('input');
      cy.get('#timeBar .ts-name').should('not.contain', 'Transport 1:');
      // The last step is the newest list in transports/links.json.
      cy.request('transports/links.json').then(res => {
        const all = res.body.transports;
        const last = Object.keys(all).filter(k => all[k].people)
          .sort((a, b) => String(all[a].date).localeCompare(String(all[b].date)) || (+a) - (+b)).pop();
        cy.get('#timeBar .ts-name').should('contain', all[last].label).and('contain', all[last].to);
      });
    });
    cy.get('#tsClose').click();
    cy.get('#timeBar').should('not.be.visible');
    cy.get('#setTime').should('not.be.checked');
    cy.window().its('localStorage').invoke('getItem', 'lehmann.showTime').should('eq', '0');
  });

  it('stays hidden without experiments, even when switched on before', () => {
    cy.visitApp('/', w => w.localStorage.setItem('lehmann.showTime', '1'));
    cy.get('#layersFab').click();
    cy.get('#expSection').should('not.be.visible');
    cy.get('#timeBar').should('not.be.visible');
  });
});
