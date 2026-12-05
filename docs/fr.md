# Prosegur Alarm

Alarmes Prosegur : armer, désarmer, état de l'alarme, caméras. Cloud uniquement : Gladys dialogue avec le service Prosegur Smart, comme l'application Prosegur.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Prosegur Alarm** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et renseignez :

- **Identifiant** et **Mot de passe** : ceux de votre application Prosegur Smart.
- **Pays** : Espagne, Portugal, Argentine, Chili, Colombie, Paraguay ou Uruguay.
- **Intervalle de rafraîchissement** : fréquence de lecture de l'état de l'alarme (une minute minimum, 2 minutes par défaut).

Enregistrez, puis utilisez **Tester la connexion** : le nombre d'installations et de caméras trouvées s'affiche. Le mot de passe n'est envoyé qu'à Prosegur.

## Utilisation

Ouvrez l'onglet **Découverte** : chaque installation apparaît comme une centrale d'alarme, chaque caméra comme une caméra.

Une centrale d'alarme a quatre fonctionnalités :

- **Armée** : allumée pour armer totalement, éteinte pour désarmer.
- **Armée partiellement** : allumée pour armer partiellement, éteinte pour désarmer.
- **Alarme déclenchée** : active pendant que l'alarme sonne.
- **État** : `disarmed`, `armed`, `partial`, `triggered`, `power_failure` ou `unknown`.

L'état est lu par interrogation : un changement fait ailleurs (clavier, application Prosegur) apparaît au prochain rafraîchissement. Les caméras prennent une photo à la demande : une vue en direct peut prendre une dizaine de secondes, et une image de plus de 110 Ko est refusée.

## Scènes et tableaux de bord

Déclencheurs :

- **État de l'alarme modifié** : filtre par centrale et nouvel état ; variables `status`, `previous_status`, `installation`.
- **Alarme déclenchée** : une intrusion a été détectée ; variable `installation`.

Actions : **Armer l'alarme** (totale ou partielle), **Désarmer l'alarme**, **Lire l'état de l'alarme** ; chacune renvoie l'état obtenu (`status`). Un état causé par une action de scène ne déclenche pas les déclencheurs : une scène ne peut pas boucler sur elle-même.

Widget **Alarme Prosegur** : l'état de vos centrales et des boutons pour armer, armer partiellement ou désarmer.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-prosegur-alarm/issues).
