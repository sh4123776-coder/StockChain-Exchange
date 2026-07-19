import { TestBed } from '@angular/core/testing';
import { ComprendreComponent } from './comprendre.component';

describe('ComprendreComponent', () => {
  it('explique le parcours technique complet de la plateforme', async () => {
    await TestBed.configureTestingModule({ imports: [ComprendreComponent] }).compileComponents();

    const fixture = TestBed.createComponent(ComprendreComponent);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Oracle = vérité opérationnelle');
    expect(element.textContent).toContain('Fabric = preuve d’intégrité');
    expect(element.textContent).toContain('Trois organisations, un réseau');
    expect(element.querySelector('.limites')).toBeNull();
    expect(element.querySelectorAll('.couches article')).toHaveLength(4);
    expect(element.querySelectorAll('.chronologie article')).toHaveLength(7);
  });
});
