// Transport research layers and the link review panel (Dec 2026).
// Each transport with a people file in transports/links.json gets a switch
// in the Layers panel's Transports section; the review panel keeps decisions in this browser
// until they are downloaded as links.json.

describe('transport research layers', () => {
  let transports = [];

  before(() => {
    cy.request('transports/links.json').then((res) => {
      transports = Object.keys(res.body.transports).filter((t) => res.body.transports[t].people);
    });
  });

  beforeEach(() => {
    cy.viewport(1280, 800);
    cy.clearLocalStorage();
    cy.visitApp();
  });

  const openSettings = () => {
    cy.get('#layersFab').click();
    cy.get('#layersPanel').should('have.class', 'open');
    cy.get('.lyrGroup[data-group="transports"]').should('have.attr', 'open');
  };

  it('lists one switch per transport with research data', () => {
    openSettings();
    cy.get('#tlRows input[type="checkbox"]').should('have.length', transports.length);
    // The Layers panel scrolls; scroll to the button the way a person
    // would before checking it.
    if (transports.length) cy.get('#tlReviewBtn').scrollIntoView().should('be.visible');
  });

  it('includes Transports 6 to 8 to Łódź, without the people struck from their lists', () => {
    openSettings();
    cy.get('#tlRows').should('contain', 'Łódź');
    cy.request('transports/transport-06-lodz-1941-10-15/people.json').then((res) => {
      expect(res.body.people).to.have.length(1000);
      const names = res.body.people.map((p) => p.s);
      expect(names).to.include('ANDACHT');
      expect(names).not.to.include('FLASCHNER');
    });
    cy.request('transports/transport-07-lodz-1941-10-19/people.json').then((res) => {
      expect(res.body.people).to.have.length(999);
      const names = res.body.people.map((p) => p.s);
      expect(names).to.include('PLATZEK');
      expect(names).not.to.include('SCHWARZKOPF');
    });
    cy.request('transports/transport-08-lodz-1941-10-23/people.json').then((res) => {
      expect(res.body.people).to.have.length(1000);
      const names = res.body.people.map((p) => p.s);
      expect(names).to.include('TAUSIK');
      expect(names).not.to.include('DENKSCHERZ');
    });
  });

  it('turning a transport on adds its pins layer, off hides it', function () {
    if (!transports.length) this.skip();
    const t = transports[0];
    openSettings();
    cy.get('#tlOn-' + t).check({force: true});
    cy.window().its('localStorage').invoke('getItem', 'lehmann.tlOn').should('contain', t);
    cy.window().should((win) => {
      expect(win.eval(`map.getLayoutProperty('tl-${t}', 'visibility')`)).to.eq('visible');
      expect(win.eval(`map.getSource('tl-${t}')._data.features.length`)).to.be.greaterThan(0);
    });
    cy.get('#tlOn-' + t).uncheck({force: true});
    cy.window().should((win) => {
      expect(win.eval(`map.getLayoutProperty('tl-${t}', 'visibility')`)).to.eq('none');
    });
  });

  it('review panel: pick an address, see it pending, undo it', function () {
    if (!transports.length) this.skip();
    openSettings();
    cy.get('#tlReviewBtn').click();
    cy.get('#tlReview').should('be.visible');
    cy.get('#tlRvCounts').invoke('text').should('match', /\d+/);
    cy.get('#tlRvDl').should('be.disabled');
    cy.get('#tlRvF').select('several');
    cy.get('#tlRvBody .tl-person').should('exist').invoke('attr', 'data-pk').then((pk) => {
      cy.get('#tlRvBody .tl-cand').should('have.length.greaterThan', 1);
      cy.get('#tlRvBody [data-act="pick"]').first().click();
      cy.get('#tlRvPending').invoke('text').should('match', /^1\b/);
      cy.get('#tlRvDl').should('not.be.disabled');
      cy.window().then((win) => {
        const saved = JSON.parse(win.localStorage.getItem('lehmann.tlReview.v1'));
        expect(saved[pk].a.length).to.be.greaterThan(0);
      });
      const [t, n] = [pk.slice(0, pk.indexOf(':')), pk.slice(pk.indexOf(':') + 1)];
      cy.window().then((win) => win.eval(`tlOpenReview('${t}', '${n}')`));
      cy.get(`#tlRvBody .tl-person[data-pk="${pk}"]`).should('exist');
      cy.get('#tlRvBody .tl-chosen').should('have.length', 1);
      cy.get('#tlRvBody [data-act="undo"]').first().click();
      cy.get('#tlRvDl').should('be.disabled');
    });
    cy.get('#tlRvClose').click();
    cy.get('#tlReview').should('not.be.visible');
  });

  it('none of these marks the person as not in the directory', function () {
    if (!transports.length) this.skip();
    openSettings();
    cy.get('#tlReviewBtn').click();
    cy.get('#tlRvF').select('likely');
    cy.get('#tlRvBody .tl-person').invoke('attr', 'data-pk').then((pk) => {
      cy.get('#tlRvBody [data-act="none"]').click();
      cy.get('#tlRvF').select('rejected');
      cy.get(`#tlRvBody .tl-person[data-pk="${pk}"]`).should('exist');
    });
  });
});
