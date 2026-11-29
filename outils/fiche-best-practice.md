# Fiche : 10 conseils pour débuter avec Claude Code

Source : [shanraisshan/claude-code-best-practice](https://github.com/shanraisshan/claude-code-best-practice), section « Tips and tricks ». Traduit et résumé en français.

1. **Commencez en mode plan.** Faites valider le plan avant de laisser Claude écrire du code.
2. **Surveillez le contexte.** Les résultats se dégradent autour de 40 % de contexte utilisé. Un débutant doit viser de rester sous 40 % et penser à conclure vers 60 %.
3. **Nouvelle tâche, nouvelle session.** Faites `/clear` quand vous changez de sujet. Gardez la session seulement pour des tâches liées.
4. **`/compact` avec une consigne** (par exemple « garde la partie authentification ») vaut mieux que la compaction automatique.
5. **Revenez en arrière plutôt que corriger.** Après un essai raté, double Échap ou `/rewind`, puis reformulez avec ce que vous avez appris. Les erreurs et corrections encombrent le contexte.
6. **Utilisez des sous-agents** pour les recherches lourdes : lectures de fichiers et pistes abandonnées restent chez eux, seul le résumé revient dans votre contexte.
7. **Gardez `CLAUDE.md` court**, sous 200 lignes. Il doit contenir les commandes pour lancer, construire et tester le projet.
8. **Soyez précis dans vos demandes.** Plus la consigne est détaillée, meilleur est le résultat.
9. **Transformez ce que vous répétez** plus d'une fois par jour en commande ou en skill.
10. **Gardez de bonnes habitudes :** petits commits fréquents (au moins un par heure), captures d'écran quand vous êtes bloqué, `/doctor` en cas de problème d'installation, mise à jour régulière de Claude Code.

Commandes utiles : `/context` (voir l'usage du contexte), `/usage` (limites du forfait), `/model` (changer de modèle), `/clear`, `/compact`, `/rewind`.
