// Sounds-like search (Dec 2026, experimental).

describe('Sounds-like search', () => {
  beforeEach(() => {
    cy.viewport(1280, 800);
    cy.clearLocalStorage();
  });

  it('is off by default and adds marked rows at the end when on', () => {
    cy.visitApp('/?exp=1');
    cy.get('#layersFab').click();
    cy.get('#expRows #setSounds').should('exist').and('not.be.checked');
    cy.get('#setSounds').check({force: true});
    cy.get('#layersFab').click();
    cy.get('#q').type('szwarc');
    cy.window({timeout: 30000}).should(win => {
      expect(win.eval('resSound ? resSound.size : 0')).to.be.greaterThan(100);
      expect(win.eval('resIds[resIds.length - 1][2]')).to.eq(3);
    });
    cy.get('#pagejump input').then($i => {
      cy.wrap($i).clear().type($i.attr('max'));
    });
    cy.get('#pagejump button').click();
    cy.get('#results .rrow .pill-snd', {timeout: 20000}).should('exist').first().should('contain', 'sounds like');
  });

  it('adds nothing when off', () => {
    cy.visitApp('/?exp=1');
    cy.get('#q').type('szwarc');
    cy.get('#resHead', {timeout: 30000}).should('exist');
    cy.window().should(win => { expect(win.eval('resSound')).to.eq(null); });
    cy.get('#results .pill-snd').should('not.exist');
  });
});
