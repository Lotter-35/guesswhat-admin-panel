# GuessWhat — Admin Panel

> **Panel d'administration** pour le jeu [GuessWhat](https://guesswhat.up.railway.app/) — gérez votre bibliothèque d'images, les réponses et les catégories directement depuis votre navigateur.

🔗 **GitHub Pages (panel) :** [https://lotter-35.github.io/guesswhat-admin-panel/](https://lotter-35.github.io/guesswhat-admin-panel/)  
🎮 **Le jeu :** [https://guesswhat.up.railway.app/](https://guesswhat.up.railway.app/)

---

## À quoi ça sert ?

GuessWhat est un jeu de devinettes en ligne où les joueurs doivent identifier une image à partir d'indices progressifs. Ce panel permet à l'administrateur de gérer la base de données du jeu :

- **Bibliothèque d'images** — vue galerie ou vue liste avec tri, filtres, sélection multiple
- **Gestion des réponses** — nom principal, réponses secondaires (aliases), catégories/indices
- **Contributeurs** — chaque image est associée à un auteur
- **Import en masse** — drag & drop de fichiers, barre de progression
- **Export** — génération de rapports HTML
- **Lightbox** — prévisualisation et édition inline de chaque image

---

## Fonctionnalités

### Vue galerie
- Grille responsive avec miniatures
- Sélection par clic, Ctrl+clic, Shift+clic et **lasso** (glisser-déposer)
- Tri par date, nom, auteur
- Filtres par catégorie, contributeur, statut actif/inactif

### Vue liste
- Tableau avec colonnes **réordonables par drag & drop**
- Colonnes redimensionnables
- Scroll horizontal quand la fenêtre est étroite
- Colonnes : sélection · nom · rép. secondaires · catégories · fichier · auteur · date · lien

### Thèmes
- 7 thèmes de couleur (vert, bleu, violet, rouge, orange, jaune, cyan)
- Slider de saturation
- Mémorisation du thème dans `localStorage`

### Particules
- Système de particules interactif en arrière-plan (canvas)
- Réaction à la souris, liens moléculaires entre particules proches

---

## Stack technique

| Couche | Technologie |
|--------|------------|
| Frontend | HTML + CSS + JavaScript vanilla |
| Hébergement | GitHub Pages |
| Backend / BDD | [Supabase](https://supabase.com/) (PostgreSQL + Storage) |
| Jeu en ligne | Node.js + Railway |

---

## Structure du projet

```
GuessWhat-DB-Panel/
├── index.html          # Structure principale (login + app)
├── style.css           # Tous les styles (thèmes, composants, vue liste...)
├── app.js              # Logique principale (galerie, lightbox, filtres, lasso...)
├── particles.js        # Système de particules canvas
└── theme-switcher.js   # Switcher de thèmes + saturation
```

---

## Lancer localement

Aucune dépendance à installer. Il suffit d'ouvrir `index.html` dans un navigateur (ou de servir le dossier avec un serveur local comme [Live Server](https://marketplace.visualstudio.com/items?itemName=ritwickdey.LiveServer)).

> ⚠️ Le panel requiert des identifiants Supabase valides pour fonctionner (login email/mot de passe via Supabase Auth).

---

## Licence

Usage privé — projet personnel.
