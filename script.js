const toutesLesLignes = [];
const colonnesScores = ["C8", "C7", "C6", "C5", "C4", "C3", "C2", "C1", "CS"];
const codes = [
    "1000", // No Extension
    "0100", // People from Below
    "0010", // Under Starry Skies
    "0001", // Beyond the Veil
    "0110", // People from Below + Under Starry Skies
    "0101", // People from Below + Beyond the Veil
    "0011", // Under Starry Skies + Beyond the Veil
    "0111"  // People from Below + Under Starry Skies + Beyond the Veil
];
const selection = new Set(["all"]);
const couleurs_a = ["#ffdd94", "#f7ae83", "#ef776e", "#e73458", "#95254c"];
const couleurs_b = ["#ffdd94", "#f7ae83", "#ef776e", "#e73458", "#95254c"];
// const couleurs_x = ["#f9c4a7", "#f191a3", "#c473a7", "#7f5ca3", "#4c3c90"];

// Thème tiré au hasard à chaque chargement
const theme = Math.random() < 0.5
    ? { accent: "#e73458", quintiles: couleurs_a }
    : { accent: "#e73458", quintiles: couleurs_b };

document.documentElement.style.setProperty("--accent", theme.accent);


// ==================================================
// CSV
// ==================================================

async function lireCSV(url) {
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(`Fichier introuvable : ${url}`);
    }

    const lignes = (await response.text()).trim().split(/\r?\n/);

    if (lignes.length < 2) return [];

    const entetes = lignes[0]
        .split(",")
        .map(x => x.trim().replace(/^"|"$/g, ""));

    return lignes.slice(1).map(ligne => {
        const valeurs = ligne
            .split(",")
            .map(x => x.trim().replace(/^"|"$/g, ""));

        return Object.fromEntries(
            entetes.map((entete, i) => [entete, valeurs[i]])
        );
    });
}


// ==================================================
// CHARGEMENT DES PARTIES
// ==================================================

async function chargerParties() {
    for (let numero = 1; ; numero++) {
        const partie = String(numero).padStart(4, "0");
        let lignes;
        let code;

        for (code of codes) {
            try {
                lignes = await lireCSV(`r/data/faraway_game_${partie}_${code}.csv`);
                break;
            } catch {
                // on essaie le code suivant
            }
        }

        if (!lignes) break;

        lignes.forEach(ligne => {
            ligne.partie = partie;
            ligne.score = calculerScore(ligne);
            ligne.extensions = ["ext1", "ext2", "ext3"]
                .filter((_, i) => code[i + 1] === "1");
            toutesLesLignes.push(ligne);
        });
    }
}


// ==================================================
// ONGLETS
// ==================================================

function initialiserOnglets() {
    const boutons = document.querySelectorAll("#onglets button");

    boutons.forEach(bouton => {
        bouton.addEventListener("click", () => {
            boutons.forEach(b => {
                b.classList.toggle("actif", b === bouton);
                document.getElementById(b.dataset.vue).hidden = b !== bouton;
            });
        });
    });
}


// ==================================================
// LISTE DES PARTIES
// ==================================================

const nomsExtensions = {
    ext1: "People from Below",
    ext2: "Under Starry Skies",
    ext3: "Beyond the Veil"
};

function afficherParties() {
    const parties = {};

    toutesLesLignes.forEach(ligne => {
        parties[ligne.partie] ??= [];
        parties[ligne.partie].push(ligne);
    });

    const blocs = Object.keys(parties)
        .sort((a, b) => Number(b) - Number(a)) // la plus récente en haut
        .map(numero => {
            const joueuses = [...parties[numero]].sort((a, b) => b.score - a.score);
            const extensions = joueuses[0].extensions
                .map(ext => nomsExtensions[ext])
                .join(" + ") || "none";

            const bloc = document.createElement("div");
            bloc.className = "partie";

            const titre = document.createElement("div");
            titre.className = "partie-titre";
            titre.textContent = `GAME ${Number(numero)} | extension(s) : ${extensions}`;
            bloc.appendChild(titre);

            joueuses.forEach(joueuse => {
                const ligne = document.createElement("div");
                ligne.textContent = `${joueuse.joueuse} : ${joueuse.score}`;
                bloc.appendChild(ligne);
            });

            return bloc;
        });

    document.getElementById("liste-parties").replaceChildren(...blocs);
}


// ==================================================
// FILTRES
// ==================================================

function filtrerLignes() {
    if (selection.has("all")) return toutesLesLignes;

    if (selection.has("none")) {
        return toutesLesLignes.filter(l => l.extensions.length === 0);
    }

    // exactement les extensions sélectionnées, ni plus ni moins
    return toutesLesLignes.filter(l =>
        l.extensions.length === selection.size &&
        l.extensions.every(ext => selection.has(ext))
    );
}

function initialiserFiltres() {
    const boutons = document.querySelectorAll("#filtres button");

    boutons.forEach(bouton => {
        bouton.addEventListener("click", () => {
            const filtre = bouton.dataset.filtre;

            if (filtre === "all" || filtre === "none") {
                selection.clear();
                selection.add(filtre);
            } else {
                selection.delete("all");
                selection.delete("none");

                if (selection.has(filtre)) {
                    selection.delete(filtre);
                } else {
                    selection.add(filtre);
                }
            }

            if (selection.size === 0) selection.add("all");

            boutons.forEach(b =>
                b.classList.toggle("actif", selection.has(b.dataset.filtre))
            );

            actualiserAffichage();
        });
    });
}


// ==================================================
// SCORE ET MÉDIANE
// ==================================================

function calculerScore(joueur) {
    return colonnesScores.reduce((total, colonne) => {
        const valeur = Number(joueur[colonne]);
        return Number.isNaN(valeur) ? total : total + valeur;
    }, 0);
}

function calculerMediane(valeurs) {
    const triees = [...valeurs].sort((a, b) => a - b);
    const milieu = Math.floor(triees.length / 2);

    return triees.length % 2
        ? triees[milieu]
        : (triees[milieu - 1] + triees[milieu]) / 2;
}


// ==================================================
// STATISTIQUES PAR JOUEUSE
// ==================================================

function calculerStatistiquesJoueuses(lignes) {
    const joueuses = {};
    const parties = {};

    lignes.forEach(joueur => {
        const nom = joueur.joueuse;

        joueuses[nom] ??= { nom, scores: [], victoires: 0 };
        joueuses[nom].scores.push(joueur.score);

        parties[joueur.partie] ??= [];
        parties[joueur.partie].push(joueur);
    });

    // Victoires
    Object.values(parties).forEach(partie => {
        const meilleurScore = Math.max(...partie.map(j => j.score));

        partie.forEach(joueur => {
            if (joueur.score === meilleurScore) {
                joueuses[joueur.joueuse].victoires++;
            }
        });
    });

    // Top 20
    const tousLesScores = lignes
        .map(j => j.score)
        .sort((a, b) => b - a);

    const limiteTop20 =
        tousLesScores[Math.min(19, tousLesScores.length - 1)];

    return Object.values(joueuses)
        .map(({ nom, scores, victoires }) => ({
            nom,
            parties: scores.length,
            pourcentageVictoire: victoires / scores.length * 100,
            scoresTop20: scores.filter(s => s >= limiteTop20).length,
            meilleurScore: Math.max(...scores),
            scoreMin: Math.min(...scores),
            scoreMedian: calculerMediane(scores)
        }))
        .filter(joueuse => joueuse.parties > 3)
        .sort((a, b) => b.parties - a.parties);
}


// ==================================================
// TABLEAU DES JOUEUSES
// ==================================================

function afficherTableauJoueuses(statistiques) {

    const conteneur = document.getElementById("tableau-joueuses");

    if (statistiques.length === 0) {
        conteneur.innerHTML = "<i>Pas assez de parties dans cette configuration.</i>";
        return;
    }

    const colonnes = [
        ["<br>player", "col-left"],
        ["nb <br>games", "col-right"],
        ["% <br>win", "col-right"],
        ["nb <br>top20", "col-right"],
        ["max <br>score", "col-right"],
        ["min <br>score", "col-right"],
        ["median <br>score", "col-right"]
    ];

    const tableau = document.createElement("table");

    tableau.innerHTML = `
        <thead>
            <tr>
                ${colonnes.map(([texte, classe]) =>
                    `<th class="${classe}">${texte}</th>`
                ).join("")}
            </tr>
        </thead>
        <tbody>
            ${statistiques.map(joueuse => {
                const valeurs = [
                    joueuse.nom,
                    joueuse.parties,
                    Math.round(joueuse.pourcentageVictoire),
                    joueuse.scoresTop20,
                    joueuse.meilleurScore,
                    joueuse.scoreMin,
                    Math.round(joueuse.scoreMedian)
                ];

                return `<tr>${valeurs.map((valeur, i) =>
                    `<td class="${colonnes[i][1]}">${valeur}</td>`
                ).join("")}</tr>`;
            }).join("")}
        </tbody>
    `;

    document.getElementById("tableau-joueuses").replaceChildren(tableau);
}


// ==================================================
// GRAPHIQUE DES SCORES
// ==================================================

function afficherGraphiqueScores(lignes, statistiques) {
    const conteneur = document.getElementById("graphique-scores");

    if (statistiques.length === 0) {
        conteneur.innerHTML = "<i>Pas assez de parties dans cette configuration.</i>";
        return;
    }

    const noms = statistiques.map(j => j.nom);
    const donnees = lignes.filter(l => noms.includes(l.joueuse));
    const scores = donnees.map(l => l.score);

    const min = Math.floor(Math.min(...scores) / 10) * 10;
    const max = Math.max(Math.ceil(Math.max(...scores) / 10) * 10, min + 10);

    const largeur = 460;
    const gauche = 65;
    const droite = 10;
    const hauteurLigne = 30;
    const hauteur = noms.length * hauteurLigne + 20;
    const ecart = 0.2 * hauteurLigne;

    const x = score =>
        gauche + (score - min) / (max - min) * (largeur - gauche - droite);

    let svg = "";

    // Lignes verticales et graduations
    for (let v = min; v <= max; v += 10) {
        svg += `
            <line x1="${x(v)}" x2="${x(v)}" y1="0" y2="${hauteur - 20}" stroke="#ddd"/>
            <text x="${x(v)}" y="${hauteur - 6}" text-anchor="middle">${v}</text>`;
    }

    // Une ligne par joueuse
    noms.forEach((nom, i) => {
        const centre = i * hauteurLigne + hauteurLigne / 2;

        svg += `<text x="${gauche - 10}" y="${centre + 3}" text-anchor="end">${nom}</text>`;

        const scoresJoueuse = donnees
            .filter(l => l.joueuse === nom)
            .map(l => l.score);

        // Score de sa partie la plus récente dans la sélection
        const dernierScore = scoresJoueuse.at(-1);

        const groupes = {};
        scoresJoueuse.forEach(s => groupes[s] = (groupes[s] || 0) + 1);

        Object.entries(groupes).forEach(([score, n]) => {
            for (let k = 0; k < n; k++) {
                const y = centre + (k - (n - 1) / 2) * ecart;

                // Un seul point en rouge, même si le score apparaît plusieurs fois
                const dernier = Number(score) === dernierScore && k === n - 1;

                svg += `<circle cx="${x(Number(score))}" cy="${y}" r="3"
                            fill="${dernier ? theme.accent : "#303030"}"
                            fill-opacity="1">
                            <title>${nom} : ${score}${dernier ? " (dernière partie)" : ""}</title>
                        </circle>`;
            }
        });
    });

    conteneur.innerHTML = `
        <svg viewBox="0 0 ${largeur} ${hauteur}" width="100%"
             font-size="10" fill="#9d9d9c">
            ${svg}
        </svg>`;
}


// ==================================================
// GRAPHIQUE DES QUINTILES
// ==================================================

function calculerQuantile(triees, p) {
    const position = (triees.length - 1) * p;
    const bas = Math.floor(position);
    const haut = Math.ceil(position);

    return triees[bas] + (triees[haut] - triees[bas]) * (position - bas);
}

function afficherGraphiqueQuintiles(lignes, statistiques) {
    const conteneur = document.getElementById("graphique-quintiles");

    if (statistiques.length === 0) {
        conteneur.innerHTML = "<i>Pas assez de parties dans cette configuration.</i>";
        return;
    }

    const triees = lignes.map(l => l.score).sort((a, b) => a - b);
    const seuils = [0.2, 0.4, 0.6, 0.8].map(p => calculerQuantile(triees, p));

    const largeur = 460;
    const gauche = 65;
    const largeurBarre = largeur - gauche;
    const hauteurBarre = 22;
    const espace = 4;
    const hauteurLigne = hauteurBarre + espace;
    const basBarres = statistiques.length * hauteurLigne;

    let svg = "";

    statistiques.forEach((joueuse, i) => {
        const scores = lignes
            .filter(l => l.joueuse === joueuse.nom)
            .map(l => l.score);

        // Nombre de scores dans chaque tranche
        const effectifs = [0, 0, 0, 0, 0];

        scores.forEach(score => {
            const tranche = seuils.findIndex(seuil => score <= seuil);
            effectifs[tranche === -1 ? 4 : tranche]++;
        });

        const y = i * hauteurLigne;
        const yTexte = y + hauteurBarre / 2 + 3;
        let x = gauche;

        svg += `<text x="${gauche - 10}" y="${yTexte}" text-anchor="end">${joueuse.nom}</text>`;

        effectifs.forEach((effectif, k) => {
            const part = effectif / scores.length;
            const l = part * largeurBarre;

            svg += `
                <rect x="${x}" y="${y}" width="${Math.max(l - espace, 0)}" height="${hauteurBarre}"
                    fill="${theme.quintiles[k]}">
                    <title>${joueuse.nom} : ${Math.round(part * 100)} %</title>
                </rect>`;

            if (part >= 0.07) {
                svg += `
                    <text x="${x + (l - espace) / 2}" y="${yTexte}" text-anchor="middle" fill= "#fff">
                        ${Math.round(part * 100)}
                    </text>`;
            }

            x += l;
        });
    });

    // Légende
    const s = seuils.map(Math.floor);
    const tranches = [
        `≤ ${s[0]}`,
        `${s[0] + 1}-${s[1]}`,
        `${s[1] + 1}-${s[2]}`,
        `${s[2] + 1}-${s[3]}`,
        `> ${s[3]}`
    ];

    tranches.forEach((texte, k) => {
        const x = gauche + k * (largeurBarre / 5);

        svg += `
            <rect x="${x}" y="${basBarres + 8}" width="10" height="10"
                fill="${theme.quintiles[k]}">
            <text x="${x + 15}" y="${basBarres + 16}">${texte}</text>`;
    });

    conteneur.innerHTML = `
        <svg viewBox="0 0 ${largeur} ${basBarres + 22}" width="100%"
            font-size="10" fill="#9d9d9c">
            ${svg}
        </svg>`;
}


// ==================================================
// CLASSEMENT ET TABLEAU DES SCORES
// ==================================================

function classerScores(liste) {
    let rang = 0;
    let scorePrecedent;

    return [...liste]
        .sort((a, b) => b.score - a.score || a.ordre - b.ordre)
        .map((joueur, index) => {
            if (joueur.score !== scorePrecedent) {
                rang = index + 1;
                scorePrecedent = joueur.score;
            }

            return { ...joueur, rang };
        });
}

function afficherTableauScores(lignes) {

    if (lignes.length === 0) {
        document.getElementById("tableau-scores").innerHTML =
            "<i>Aucune partie dans cette configuration.</i>";
        return;
    }

    const parties = [...new Set(toutesLesLignes.map(j => j.partie))].sort();

    const dernierePartie1 = parties.at(-1);
    const dernierePartie2 = parties.at(-2);
    const dernierePartie3 = parties.at(-3);

    const scores = lignes.map((joueur, ordre) => ({
        id: `${joueur.partie}_${ordre}`,
        joueuse: joueur.joueuse,
        score: joueur.score,
        partie: joueur.partie,
        ordre
    }));

    const classement = classerScores(scores);

    const colonnes = [
        ["rank", "col-right"],
        ["player", "col-left"],
        ["score", "col-right"],
        ["new", "col-left"],
        ["rank", "col-right"],
        ["player", "col-left"],
        ["score", "col-right"],
        ["new", "col-left"]
    ];

    const tableau = document.createElement("table");

    tableau.innerHTML = `
        <thead>
            <tr>
                ${colonnes.map(([texte, classe]) =>
                    `<th class="${classe}">${texte}</th>`
                ).join("")}
            </tr>
        </thead>
        <tbody></tbody>
    `;

    const tbody = tableau.querySelector("tbody");

    for (let i = 0; i < Math.ceil(classement.length / 2); i++) {
        const gauche = classement[i];
        const droite = classement[classement.length - 1 - i];
        const joueurs = [gauche];

        if (droite && droite.id !== gauche.id) {
            joueurs.push(droite);
        }

        const ligne = document.createElement("tr");

        joueurs.forEach(joueur => {
            const nouveau =
                joueur.partie === dernierePartie1 ? "x1"
                : joueur.partie === dernierePartie2 ? "x2"
                : joueur.partie === dernierePartie3 ? "x3"
                : "";

            const valeurs = [joueur.rang, joueur.joueuse, joueur.score, nouveau];

            valeurs.forEach((valeur, index) => {
                const cellule = document.createElement("td");
                cellule.textContent = valeur;
                cellule.classList.add(colonnes[index][1]);

                if (["x1", "x2", "x3"].includes(valeur)) {
                    cellule.classList.add("new");
                }

                ligne.appendChild(cellule);
            });
        });

        while (ligne.children.length < 8) {
            ligne.appendChild(document.createElement("td"));
        }

        tbody.appendChild(ligne);
    }

    document.getElementById("tableau-scores").replaceChildren(tableau);
}


// ==================================================
// AFFICHAGE
// ==================================================

function actualiserAffichage() {
    const lignes = filtrerLignes();
    const scores = lignes.map(j => j.score);
    const nombreDeParties = new Set(lignes.map(j => j.partie)).size;

    const resume = scores.length === 0
        ? []
        : [
            ["parties", nombreDeParties],
            ["scores", scores.length],
            ["max", Math.max(...scores)],
            ["min", Math.min(...scores)],
            ["médian", calculerMediane(scores)]
        ];

    document.getElementById("stats").innerHTML = resume.length === 0
        ? "<i>Aucune partie dans cette configuration.</i>"
        : resume.map(([nom, valeur]) =>
            `<div><strong>${valeur}</strong><span>${nom}</span></div>`
        ).join("");

    const statistiques = calculerStatistiquesJoueuses(lignes);

    afficherTableauJoueuses(statistiques);
    afficherGraphiqueScores(lignes, statistiques);
    afficherGraphiqueQuintiles(lignes, statistiques);
    afficherTableauScores(lignes);
}

async function afficherStatistiques() {
    initialiserOnglets();

    try {
        await chargerParties();
        afficherParties();
        initialiserFiltres();
        actualiserAffichage();
    } catch (erreur) {
        console.error(erreur);
        document.getElementById("stats").innerHTML = "<i>Erreur lors du chargement des données.</i>";
        ["tableau-joueuses", "graphique-scores", "tableau-scores", "graphique-quintiles", "liste-parties"]
            .forEach(id => document.getElementById(id).textContent = "");
    }
}

afficherStatistiques();