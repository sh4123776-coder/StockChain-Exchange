import { Component } from '@angular/core';
import { ActionTechnique, GuideActionsComponent } from '../shared/guide-actions.component';

interface CoucheSecurite {
  icone: string;
  titre: string;
  resume: string;
  points: readonly string[];
  ton: string;
}

interface EtapeTransaction {
  numero: string;
  titre: string;
  description: string;
  technologie: string;
}

@Component({
  standalone: true,
  imports: [GuideActionsComponent],
  templateUrl: './comprendre.component.html',
  styleUrl: './comprendre.component.scss',
})
export class ComprendreComponent {
  readonly actionsFonctionnement: readonly ActionTechnique[] = [
    {
      action: 'Consulter le parcours d’un achat',
      description: 'Suit les contrôles depuis le clic « Acheter » jusqu’à la preuve distribuée.',
      traitement:
        'Cette page explique les responsabilités d’Angular, Spring Security, Oracle, de la boîte d’envoi et de Fabric.',
      resultat: 'Aucune donnée n’est modifiée : la page est entièrement en lecture seule.',
      icone: 'bi-diagram-3',
    },
    {
      action: 'Lire l’état d’une preuve',
      description:
        'Explique les états En attente, Soumission, Confirmée, Nouvel essai et Action requise.',
      traitement:
        'Les états décrivent le traitement asynchrone de l’ancrage après la validation définitive dans Oracle.',
      resultat: 'L’utilisateur peut distinguer la transaction financière de sa preuve blockchain.',
      icone: 'bi-signpost-split',
    },
  ];
  readonly couchesSecurite: readonly CoucheSecurite[] = [
    {
      icone: 'bi-person-lock',
      titre: 'Identité protégée',
      resume: 'L’identité est vérifiée avant chaque action métier.',
      points: [
        'Mots de passe hachés avec Argon2id',
        'Jeton d’accès JWT signé en RS256 et conservé en mémoire',
        'Jeton de renouvellement rotatif, haché et placé dans un cookie HttpOnly',
      ],
      ton: 'vert',
    },
    {
      icone: 'bi-shield-check',
      titre: 'Autorisations serveur',
      resume: 'Le navigateur ne décide jamais de ce qu’un acteur peut faire.',
      points: [
        'Rôles Administrateur, Société, Banque et Client',
        'Organisation déduite du compte authentifié',
        'Comptes et organisations suspendus bloqués immédiatement',
      ],
      ton: 'bleu',
    },
    {
      icone: 'bi-database-lock',
      titre: 'Intégrité financière',
      resume: 'Un achat est entièrement validé ou entièrement annulé.',
      points: [
        'Verrouillage Oracle de l’offre, des soldes et des positions',
        'Journaux espèces et titres ajoutés sans modification rétroactive',
        'Clé d’idempotence contre les doubles débits',
      ],
      ton: 'ambre',
    },
    {
      icone: 'bi-boxes',
      titre: 'Preuve distribuée',
      resume: 'Fabric rend la preuve d’une transaction vérifiable et répliquée.',
      points: [
        'Empreinte canonique signée par l’application',
        'Approbation de deux organisations sur trois',
        'Aucune donnée personnelle ni aucun solde sur la blockchain',
      ],
      ton: 'violet',
    },
  ];

  readonly etapesTransaction: readonly EtapeTransaction[] = [
    {
      numero: '01',
      titre: 'Demande authentifiée',
      description:
        'Spring Security contrôle le JWT, le rôle, le statut et l’identité réelle de l’acheteur.',
      technologie: 'Spring Security',
    },
    {
      numero: '02',
      titre: 'Ressources verrouillées',
      description:
        'Oracle verrouille les lignes critiques pour empêcher deux acheteurs d’obtenir les mêmes dernières actions.',
      technologie: 'Verrous Oracle',
    },
    {
      numero: '03',
      titre: 'Règles revérifiées',
      description:
        'Quantité, solde, propriété, relation vendeur–acheteur et clé d’idempotence sont contrôlés sous verrou.',
      technologie: 'Règles métier',
    },
    {
      numero: '04',
      titre: 'Mouvements atomiques',
      description:
        'Débit, crédit, titres, offre, transaction, audit et événement de preuve sont écrits ensemble.',
      technologie: 'Oracle ACID',
    },
    {
      numero: '05',
      titre: 'Validation opérationnelle',
      description:
        'Après la validation Oracle, l’achat est définitif. Une erreur avant ce point déclenche une annulation complète.',
      technologie: 'Validation / annulation',
    },
    {
      numero: '06',
      titre: 'Ancrage asynchrone',
      description:
        'Le traitement asynchrone lit la boîte d’envoi, calcule la charge canonique et soumet sa preuve à Fabric.',
      technologie: 'Boîte d’envoi fiable',
    },
    {
      numero: '07',
      titre: 'Vérification distribuée',
      description:
        'Les pairs approuvent, répliquent la preuve et permettent de comparer son empreinte à la transaction Oracle.',
      technologie: 'Fabric 2 sur 3',
    },
  ];

  readonly statutsPreuve = [
    { code: 'PENDING', libelle: 'En attente', texte: 'L’événement Oracle attend le worker.' },
    { code: 'SUBMITTING', libelle: 'Soumission', texte: 'La proposition est envoyée aux pairs.' },
    { code: 'CONFIRMED', libelle: 'Confirmée', texte: 'La preuve est inscrite et vérifiable.' },
    {
      code: 'RETRYING',
      libelle: 'Nouvel essai',
      texte: 'Fabric est indisponible ; la reprise est automatique.',
    },
    {
      code: 'DEAD_LETTER',
      libelle: 'Action requise',
      texte: 'Les essais sont épuisés ; un administrateur intervient.',
    },
  ] as const;
}
