// Story of one house (Dec 2026, experimental).

describe('Story of one house', () => {
  beforeEach(() => {
    cy.viewport(1280, 800);
    cy.clearLocalStorage();
  });

  it('lives in the Experimental section and adds a button to houses when on', () => {
    cy.visitApp('/?exp=1');
    cy.get('#layersFab').click();
    cy.get('#expRows #setStory').should('exist');
    cy.window().then(win => expect(win.eval(`hsBtnHTML(48.2, 16.3, '12')`)).to.eq(''));
    cy.get('#setStory').check({force: true});
    cy.window().then(win => {
      expect(win.eval(`hsBtnHTML(48.217863, 16.37996, '12')`)).to.contain('hs-open');
      win.eval(`document.body.insertAdjacentHTML('beforeend', '<div id="hsProbe">' + hsBtnHTML(48.217863, 16.37996, '12') + '</div>')`);
    });
    cy.get('#hsProbe .hs-open').click({force: true});
    cy.get('.hs', {timeout: 30000}).should('contain', 'Haidgasse 12');
    cy.get('.hs .hs-bar').should('have.length', 5);
  });

  it('opens from a shared link with the years, the Sammelwohnung and a copy button', () => {
    cy.visitApp('/?exp=1&house=48.217863,16.379960,12#1938/17.00/48.21786/16.37996');
    cy.get('.hs', {timeout: 30000}).should('contain', 'Haidgasse 12');
    cy.get('.hs .hs-yr').should('have.length', 5);
    cy.get('.hs .hs-sw').should('exist');
    cy.get('.hs .hs-note').should('contain', 'spelling');
    cy.get('.hs [data-hs-copy]').should('exist');
    cy.window().then(win => {
      expect(win.eval(`hsLink(hsSt.cur)`)).to.match(/\?exp=1&house=48\.217863,16\.37996\d*,12#/);
    });
  });
});
