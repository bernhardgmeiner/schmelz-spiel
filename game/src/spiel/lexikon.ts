// Wissenstafeln. Nur belegte Angaben (geprüft im Dezember 2026), Quelle steht dabei.

import type { Zweisprachig } from './orte';

export interface Eintrag { id: string; titel: Zweisprachig; text: Zweisprachig; quelle: string }

const WGW = 'Wien Geschichte Wiki';

export const LEXIKON: Eintrag[] = [
  { id: 'name', titel: { de: 'Woher der Name kommt', en: 'Where the name comes from' }, quelle: WGW, text: {
    de: 'Schon 1309 wird die Gegend als „Smeltz“ erwähnt. Bis 1683 stand hier ein Schmelzhaus. Bei der Zweiten Türkenbelagerung wurde es zerstört, der Name blieb.',
    en: 'As early as 1309 the area is mentioned as “Smeltz”. Until 1683 a smelting house stood here. It was destroyed during the Second Ottoman Siege, but the name survived.' } },
  { id: 'exerzierplatz', titel: { de: 'Der Exerzierplatz', en: 'The parade ground' }, quelle: WGW, text: {
    de: 'Von 1847 bis 1918 war die Schmelz ein Exerzier- und Paradeplatz. Jedes Frühjahr zogen hier Soldaten vor dem Kaiser vorbei. Ab 1911 wurden Teile verbaut.',
    en: 'From 1847 to 1918 the Schmelz was a drill and parade ground. Every spring, soldiers marched past the Emperor here. From 1911 parts of it were built on.' } },
  { id: 'friedhof', titel: { de: 'Die Toten vom März 1848', en: 'The dead of March 1848' }, quelle: WGW, text: {
    de: 'Am 13. März 1848 starben in Wien Menschen, die Pressefreiheit und eine Verfassung forderten. 35 von ihnen wurden am Schmelzer Friedhof begraben, seit 1888 liegen sie am Zentralfriedhof. Der Märzpark erinnert an sie.',
    en: 'On 13 March 1848 people demanding a free press and a constitution died in Vienna. 35 of them were buried in the Schmelz cemetery; since 1888 they have rested in the Central Cemetery. Märzpark (“March Park”) commemorates them.' } },
  { id: 'zukunft', titel: { de: 'Kleingärten „Zukunft“', en: 'The “Zukunft” allotments' }, quelle: 'Kleingartenverein Zukunft auf der Schmelz', text: {
    de: 'Der Kleingartenverein wurde 1920 gegründet. Heute gehören rund 660 Gärten dazu. Der Verein nennt sich die größte Anlage Mitteleuropas im verbauten Gebiet.',
    en: 'The allotment club was founded in 1920. Today it has around 660 gardens. The club describes itself as the largest site of its kind within a built-up area in Central Europe.' } },
  { id: 'nibelungen', titel: { de: 'Straßen aus der Sage', en: 'Streets from a saga' }, quelle: WGW, text: {
    de: 'Das Nibelungenviertel entstand ab Anfang der 1910er-Jahre. 1912 bekamen die Straßen Namen aus der Nibelungensage, zum Beispiel Kriemhildplatz und Hagengasse.',
    en: 'The Nibelungen quarter was built from the early 1910s. In 1912 its streets were named after figures of the Nibelungen saga, such as Kriemhildplatz and Hagengasse.' } },
  { id: 'usz', titel: { de: 'Uni-Sport nebenan', en: 'University sports next door' }, quelle: 'Universität Wien, Geschichte', text: {
    de: 'Das Universitätssportzentrum wurde von 1968 bis 1973 gebaut. Hier werden auch Sportlehrer:innen ausgebildet. Unsere Schule ist also von Sport umgeben.',
    en: 'The University Sports Centre was built between 1968 and 1973. PE teachers are trained here too, so our school is surrounded by sport.' } },
  { id: 'schule', titel: { de: 'Unsere Schule', en: 'Our school' }, quelle: 'Bezirksmuseum 15, Blog', text: {
    de: 'Das Gymnasium ist seit dem Schuljahr 1972/73 auf der Schmelz. Davor war es in der Langegasse im 8. Bezirk. Im Spiel folgt der vordere Teil des Erdgeschoßes einem Architektenplan, die anderen Räume sind nachempfunden.',
    en: 'The school has been on the Schmelz since the 1972/73 school year. Before that it was in Langegasse in the 8th district. In this game, the front of the ground floor follows an architects’ plan. The other rooms are inspired by the real ones.' } },
  { id: 'rapid', titel: { de: 'Fußball auf der Schmelz', en: 'Football on the Schmelz' }, quelle: 'Wikipedia: Schmelz (Wien)', text: {
    de: 'Der SK Rapid trug laut Überlieferung seine ersten Spiele hier auf der Schmelz aus, lange vor dem Stadion in Hütteldorf.',
    en: 'SK Rapid is said to have played its first matches here on the Schmelz, long before its stadium in Hütteldorf.' } },
  { id: 'bezirk', titel: { de: 'Rudolfsheim-Fünfhaus', en: 'Rudolfsheim-Fünfhaus' }, quelle: 'Stadt Wien, Statistik', text: {
    de: 'Der 15. Bezirk ist laut Stadt Wien der kleinste und am dichtesten besiedelte Bezirk außerhalb des Gürtels und einer der jüngsten. 2024 lebten hier 76.381 Menschen.',
    en: 'According to the City of Vienna, the 15th is the smallest and most densely populated district outside the Gürtel road and one of the youngest. In 2024, 76,381 people lived here.' } },
  { id: 'wien', titel: { de: 'Mehr als jede:r Fünfte', en: 'More than one in five' }, quelle: 'Statistik Austria, 1. 1. 2026', text: {
    de: 'Am 1. Jänner 2026 lebten 2.040.914 Menschen in Wien und 9.215.956 in ganz Österreich. Mehr als jede fünfte Person wohnt also in der Hauptstadt.',
    en: 'On 1 January 2026, 2,040,914 people lived in Vienna and 9,215,956 in all of Austria. So more than one in five live in the capital.' } },
  { id: 'marcus', titel: { de: 'Ein Wagen ohne Pferd', en: 'A carriage without a horse' }, quelle: 'Wikipedia: Schmelz (Wien)', text: {
    de: 'Der Erfinder Siegfried Marcus soll auf der Schmelz eines seiner Motorfahrzeuge ausprobiert haben. In welchem Jahr, ist nicht sicher belegt. Auch das gehört zur Geschichte: Manches bleibt offen.',
    en: 'The inventor Siegfried Marcus is said to have tested one of his motor vehicles on the Schmelz. The exact year isn’t certain. That’s part of history too: some things stay open.' } },
  { id: 'bienen', titel: { de: 'Ein Garten zum Anfassen', en: 'A hands-on garden' }, quelle: 'Landwirtschaftsministerium (BMLUK), Weltbienentag; NABU, Solitärbienen', text: {
    de: 'Ein Volk der Honigbiene hat rund 20.000 bis 50.000 Bienen. Die meisten Bienenarten leben dagegen allein. Honigbienen und Wildbienen bestäuben Blüten und helfen so mit, dass Pflanzen Früchte bilden.',
    en: 'A honey bee colony has around 20,000 to 50,000 bees. Most bee species, however, live alone. Honey bees and wild bees pollinate flowers and so help plants to bear fruit.' } },
];
