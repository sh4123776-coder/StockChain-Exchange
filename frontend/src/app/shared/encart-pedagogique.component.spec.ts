import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EncartPedagogiqueComponent } from './encart-pedagogique.component';

describe('EncartPedagogiqueComponent', () => {
  it('présente un résumé et les étapes techniques en français', async () => {
    await TestBed.configureTestingModule({
      imports: [EncartPedagogiqueComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(EncartPedagogiqueComponent);
    fixture.componentRef.setInput('titre', 'Protection de la transaction');
    fixture.componentRef.setInput('resume', 'Résumé technique.');
    fixture.componentRef.setInput('etapes', [
      {
        icone: 'bi-lock',
        titre: 'Verrouillage',
        description: 'Oracle protège les ressources critiques.',
      },
      {
        icone: 'bi-boxes',
        titre: 'Preuve distribuée',
        description: 'Fabric conserve une empreinte vérifiable.',
      },
    ]);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('MÉCANISMES TECHNIQUES');
    expect(element.textContent).toContain('Protection de la transaction');
    expect(element.querySelectorAll('.etapes article')).toHaveLength(2);
    expect(element.querySelector('a')?.getAttribute('href')).toBe('/comprendre');
  });
});
