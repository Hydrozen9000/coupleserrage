# essai-claude

Calculateur de couple de serrage d'une vis, en HTML / CSS / JavaScript pur (aucune dépendance).
Ouvrez `index.html` dans un navigateur : le résultat se met à jour à chaque choix.

## Choix proposés

1. Système : métrique (ISO) ou pouce (UNC / UNF)
2. Diamètre : M3 à M30, ou 1/4" à 1"
3. Pas : normal ou fin
4. Classe de qualité : 4.6 à 12.9, inox A2-70 / A4-80, SAE grade 2 / 5 / 8
5. État des surfaces : coefficient de frottement K de 0,08 à 0,20
6. Taux de chargement : 75 % (démontable) ou 90 % (définitif)

Résultat affiché en daN·m et N·m, et en lbf·ft pour les vis en pouce.

## Méthode de calcul

- Section résistante : `As = π/4 × (d − c × pas)²`, avec c = 0,9382 (métrique) ou 0,9743 (pouce)
- Force de serrage : `F = taux × contrainte d'épreuve × As`
- Couple : `C = K × d × F`

La classe 8.8 utilise 580 MPa jusqu'à M16 et 600 MPa au-delà. Les contraintes d'épreuve viennent de l'ISO 898-1 et de la SAE J429 (limite d'élasticité Rp0,2 pour l'inox, ISO 3506).

Valeurs recoupées avec les tableaux usuels : sections M8, M10, M12 et 1/2"-13 UNC conformes ; M8 classe 8.8 à sec ≈ 25 N·m ; 1/2"-13 grade 5 à sec ≈ 75 lbf·ft.

## Limites

- Valeur indicative : pour une pièce de sécurité, se référer à la documentation du fabricant.
- Pour l'inox, le frottement réel varie beaucoup : prévoir une marge.

## Autres outils (dossier `outils/`)

Un menu (`outils/index.html`) donne accès à : table des couples à imprimer, choix de clé ou de douille,
perçage avant taraudage, vitesse de coupe d'un foret, rapport de transmission, poulies et courroie, durée de vie d'un roulement, masse d'une pièce, force d'un vérin,
tolérances et ajustements ISO, formules (hydraulique, électricité, puissance mécanique), convertisseur d'unités et fiche de contrôle à cocher et imprimer.
Les valeurs sont indicatives : se référer à la documentation du fabricant pour les pièces de sécurité.

## Vérification des résultats

- `node tests/verifier.js` ouvre chaque page dans un navigateur et compare les résultats à des valeurs de référence recalculées autrement (nécessite Playwright).
- L'agent `verificateur-resultats` (`.claude/agents/`) lance ces tests, relit les tables de valeurs et signale les erreurs. Il ne modifie rien.
