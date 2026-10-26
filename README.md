# lamaisondeladanse
## CSS (Tailwind)

Le style est généré dans `assets/css/tailwind.css` (plus de CDN).
Après avoir ajouté ou modifié des classes Tailwind dans les pages HTML, régénérer le fichier :

```
npm install        # une seule fois
npm run build:css  # ou npm run watch:css pendant le développement
```

## Publication (Plesk)

```
npm run publier
```

Crée `site.zip` avec uniquement les fichiers du site (sans `.git`, `_archive`, `node_modules`…).
Dans Plesk → Fichiers → `httpdocs` : envoyer `site.zip`, l'extraire en remplaçant les fichiers, puis supprimer `site.zip`.
