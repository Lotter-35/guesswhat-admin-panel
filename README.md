# GuessWhat — Admin Panel

> Panel d'administration pour le jeu **[GuessWhat](https://guesswhat.up.railway.app/)** — gérez la bibliothèque d'images, les réponses et les catégories directement depuis votre navigateur.

<div align="center">

| 🎮 Le jeu | 🖥️ Admin Panel | 📤 Page Upload |
|:---------:|:--------------:|:--------------:|
| [guesswhat.up.railway.app](https://guesswhat.up.railway.app/) | [lotter-35.github.io/…](https://lotter-35.github.io/guesswhat-admin-panel/) | […/upload/](https://lotter-35.github.io/guesswhat-admin-panel/upload/) |

</div>

---

<div align="center">

<span style="color:red;font-weight:bold">⛔ SCREENSHOT HERO — Vue d'ensemble du panel (galerie + sidebar filtres + sidebar catégories + barre bulk visible). Idéalement avec plusieurs images en grille et un ou deux filtres actifs. ⛔</span>

</div>

---

## Vue d'ensemble

GuessWhat est un jeu de devinettes en ligne : les joueurs tentent d'identifier une image à partir d'indices progressifs. Ce panel centralise la gestion du contenu — images, réponses, catégories, contributeurs — avec une interface entièrement construite en JavaScript vanilla, sans framework.

---

## Fonctionnalités

### 🔐 Authentification
- Login email/mot de passe via **Supabase Auth**
- Sélection du profil contributeur à chaque session
- Session persistante (`localStorage`) avec logout propre

---

### 🖼️ Bibliothèque — Vue galerie

<span style="color:red;font-weight:bold">⛔ SCREENSHOT — Vue galerie : grille d'images, indicateurs OFF et ! NOM visibles sur certaines cartes, checkbox de sélection apparente au survol. ⛔</span>

- Grille responsive de miniatures (aspect 1:1, lazy-loading)
- Indicateur **OFF** sur les images inactives (filtre niveaux de gris)
- Indicateur **! NOM** si la réponse principale est vide
- Overlay avec nom + catégories au survol ou en mode détail

### 📋 Bibliothèque — Vue liste

<span style="color:red;font-weight:bold">⛔ SCREENSHOT — Vue liste : tableau avec colonnes, au moins une ligne sélectionnée (surlignée), séparateurs de groupe repliés/déployés. ⛔</span>

- Tableau avec **9 colonnes** redimensionnables (drag sur les séparateurs)
- **Tri par colonne** — clic en-tête (asc → desc → reset)
- **Mode détail** — séparateurs hiérarchiques repliables (statut > catégorie > auteur > date)
- Scroll horizontal sur écrans étroits, en-tête fixe au scroll

---

### 🔎 Recherche & Filtres
- Filtres : statut (actif/inactif), catégorie, contributeur, ordre de tri (date / alpha)
- **Recherche libre** — sur nom, filename, aliases, catégories, auteur, date
- **Autocomplete** avec suggestions typées (badge catégorie / alias / auteur / fichier / date)
- Section « masqué par les filtres actifs » dans les suggestions
- Bouton reset qui efface tout d'un coup

---

### ✅ Sélection

| Mécanisme | Comportement |
|-----------|-------------|
| Clic simple | Ouvre le lightbox |
| Ctrl+Clic | Toggle sélection individuelle |
| Shift+Clic | Sélection en plage |
| Glisser (lasso) | Rectangle de sélection visuel (vert pointillé) |
| Ctrl+Glisser | Ajout à la sélection existante |
| **Ctrl+A** | Sélectionner tout |

---

### 🗂️ Actions groupées (bulk)

<span style="color:red;font-weight:bold">⛔ SCREENSHOT — Barre bulk active : plusieurs images sélectionnées (coches vertes), pills catégories dans la barre, bouton supprimer visible. ⛔</span>

- Barre qui apparaît dès qu'au moins une image est sélectionnée
- **Pills catégories** — ajouter (+) ou retirer (−) une catégorie sur toute la sélection en un clic
- **Toggle actif/inactif** en masse
- **Supprimer** avec archivage préalable (voir Corbeille)
- Raccourci clavier **`Delete`** pour supprimer la sélection courante

---

### ✏️ Lightbox — Édition

<span style="color:red;font-weight:bold">⛔ SCREENSHOT — Lightbox ouvert : image à gauche, formulaire à droite avec champs remplis (réponse principale, aliases en tags, catégories cochées, métadonnées visibles). ⛔</span>

- Prévisualisation pleine hauteur à gauche, formulaire à droite
- Navigation ← → entre images (boucle, raccourcis clavier)
- Champs : réponse principale · réponses secondaires (tag input) · catégories (multi-select) · statut actif
- Métadonnées : filename, date d'ajout, auteur, **taille du fichier** (HEAD request)
- **Sauvegarde silencieuse** automatique à la fermeture ou à la navigation entre images

#### Raccourcis clavier

| Touche | Action |
|--------|--------|
| `←` `→` | Navigation entre images dans le lightbox |
| `Echap` | Fermer le lightbox (sauvegarde silencieuse) |
| `Delete` | Supprimer la sélection (hors lightbox) |
| `Ctrl+A` | Sélectionner toutes les images |

---

### 🗑️ Archivage / Corbeille
Avant toute suppression, un enregistrement est créé dans une table dédiée avec :
- Nom, filename, URL, aliases, statut, date de création
- **Nom du contributeur** en clair
- **Labels des catégories** en clair
- Timestamp de suppression

Si l'archivage échoue, la suppression est annulée et l'utilisateur est averti.

---

### 📤 Upload

<span style="color:red;font-weight:bold">⛔ SCREENSHOT — Page upload dédiée (/upload/) : 2-3 images en file d'attente avec champs remplis, drop zone en haut, boutons Envoyer tout / Vider la liste en bas. ⛔</span>

Disponible **dans le panel principal** ET sur la **[page upload dédiée](https://lotter-35.github.io/guesswhat-admin-panel/upload/)**.

- Drag & drop ou sélection de fichiers (`image/*`)
- **Compression automatique** — redimensionné à 520×520 px, ≤ 150 Ko, JPEG
- Par image : réponse principale (pré-remplie depuis le nom de fichier), réponses secondaires, catégories, toggle actif
- Envoi en masse (↑ Envoyer tout) ou retrait individuel (✕)
- Rollback automatique si l'insertion en base échoue après l'upload du fichier

---

### 🏷️ Gestion des catégories
- Ajout, renommage inline, suppression (panneau latéral droit)
- Limite 21 caractères avec compteur visible
- Suppression en cascade (retire la catégorie de toutes les images liées)

---

### 🎨 Thèmes

<span style="color:red;font-weight:bold">⛔ SCREENSHOT — Widget thème ouvert en bas à droite (slider saturation visible + bouton cycle thème), panel dans un thème non-vert (ex. cyan ou violet). ⛔</span>

7 thèmes de couleur, mode clair/sombre, slider de saturation — les photos ne sont jamais affectées par le slider.

| Thème | Couleur |
|-------|---------|
| Green | `#00e676` |
| Blue | `#5b8eff` |
| Purple | `#cf6bff` |
| Red | `#ff5252` |
| Orange | `#ffab40` |
| Yellow | `#ffd740` |
| Cyan | `#00e5ff` |

Tous les réglages (thème, dark/light, saturation) sont persistés en `localStorage`.

---

## Stack

| Couche | Techno |
|--------|--------|
| Frontend | HTML + CSS + JavaScript vanilla |
| Hébergement | GitHub Pages |
| Base de données & Auth | [Supabase](https://supabase.com/) (PostgreSQL + Storage) |
| Jeu | Node.js — Railway |

---

## Structure du projet

```
GuessWhat-DB-Panel/
├── index.html          # Panel admin principal
├── app.js              # Galerie, lightbox, upload, filtres, bulk, lasso…
├── style.css           # Thèmes, composants, vue liste, lasso, lightbox…
├── theme-switcher.js   # Widget thème/saturation/dark-mode (toutes les pages)
├── particles.js        # Canvas de particules interactif
└── upload/
    ├── index.html      # Page upload autonome
    ├── app.js          # Logique upload dédiée
    └── style.css       # Styles de la page upload
```

---

## Lancement local

Aucune dépendance. Ouvrir directement `index.html`.

> Les fonctionnalités nécessitent un accès à un projet Supabase configuré (Auth + tables + Storage).

---

## Licence

Usage privé — projet personnel.
