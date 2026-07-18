# Analyse des documents fournis

Les deux PDF constituent des cahiers de projet synthétiques. La présentation de 15 diapositives contient les exigences fonctionnelles et techniques détaillées. Son XML est lisible, mais le paquet Office ne peut pas être importé comme une présentation native valide ; l’original est donc conservé sans modification.

## Exigences retenues

- Quatre acteurs : administrateur, société, banque et client.
- Administration des organisations, émission d’actions, portefeuilles, achat, revente, historique, intégrité ACID et traçabilité blockchain.
- Angular, Spring Boot/Security/JPA, Oracle, JWT, Maven, Docker et blockchain privée.
- Les sociétés émettent, les banques achètent le primaire et revendent, les clients gèrent et revendent leurs positions.

## Décisions prises

- Le produit est une place de marché à prix fixe et non un carnet d’ordres.
- L’argent est simulé dans une devise configurable, `TND` par défaut.
- Oracle est l’autorité opérationnelle ; Fabric ne conserve que des preuves respectueuses de la vie privée.
- La promesse initiale d’une seule transaction ACID Oracle–blockchain est corrigée en transaction Oracle plus boîte d’envoi fiable.
- Le résultat utilise le coût moyen pondéré ; le résultat réalisé naît lors d’une vente et le non réalisé utilise le prix de référence.
- La continuité des répliques API et des pairs Fabric est démontrée ; Oracle Free n’est pas présenté comme hautement disponible.

## État de la présentation

Le fichier `.pptx` contient les textes et les parties de diapositives, mais échoue lors de l’import natif. Une réexportation propre depuis l’application d’origine est nécessaire avant de produire une version finale fidèle à sa mise en page.
