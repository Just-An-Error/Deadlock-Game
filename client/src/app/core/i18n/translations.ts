/**
 * UI string dictionary. UI is English-first ("misto" policy: UI EN, blurbs EN+IT).
 * Italian translations are provided for every key so the EN|IT toggle works everywhere.
 */
export type Lang = 'en' | 'it';

type Dict = Record<string, string>;

const en: Dict = {
  // Brand / nav
  'brand': 'SOULSPIRE',
  'nav.play': 'Play',
  'nav.history': 'History',
  'nav.about': 'About',
  'nav.skipToContent': 'Skip to content',

  // Consent banner
  'consent.title': 'A quick word on cookies',
  'consent.body': 'Soulspire uses no cookies and no trackers. With your permission only, it saves your climb progress, history and language in your browser — nothing leaves your device.',
  'consent.showDetails': 'What exactly gets stored?',
  'consent.hideDetails': 'Hide details',
  'consent.detail1': 'consent — your choice itself',
  'consent.detail2': 'progress — today’s climb in progress',
  'consent.detail3': 'history + language — past runs and EN/IT preference',
  'consent.accept': 'Allow',
  'consent.decline': 'No thanks',
  'consent.policy': 'Read the privacy note',

  // Home
  'home.eyebrow': 'Daily challenge',
  'home.title': 'SOULSPIRE',
  'home.subtitle': 'A daily climb for Deadlock lore. Seven riddles, thirty seconds each — the rarer your answer, the higher you rise.',
  'home.playCta': 'Play today’s climb',
  'home.how.title': 'How it works',
  'home.how.step1.title': 'Answer',
  'home.how.step1.body': 'Seven daily questions about Deadlock. You have 30 seconds for each answer.',
  'home.how.step2.title': 'Climb',
  'home.how.step2.body': 'The rarer your answer, the higher you climb inside the tower.',
  'home.how.step3.title': 'Compete',
  'home.how.step3.body': 'Complete your daily run and compare your results with other players.',
  'home.tiers.title': 'Rarity tiers',
  'home.tiers.caption': 'Meters granted per tier',
  'home.day': 'Day',
  'home.loading': 'Reading the mountain…',
  'home.error': 'The mountain is silent right now. Try again shortly.',

  // Play — question phase
  'play.question': 'Question',
  'play.of': 'of',
  'play.timeLeft': 'time left',
  'play.seconds': 's',
  'play.placeholder': 'Type your answer…',
  'play.submit': 'Lock in',
  'play.skip': 'Skip',
  'play.submitting': 'Locking in…',
  'play.pool': 'answers in the pool',

  // Play — feedback
  'play.correct': 'Correct!',
  'play.wrong': 'Not on this mountain.',
  'play.suggestionPrefix': 'Did you mean',
  'play.timeout': 'Time’s up! The cliff moved on without you.',
  'play.skipped': 'Skipped — no meters gained.',
  'play.metersGained': '+{n} m',
  'play.next': 'Next',
  'play.seeResults': 'See results',
  'play.consentHint': 'Enable cookies in the banner to keep your climb if you leave.',

  // Play — results
  'play.results.title': 'The climb is over',
  'play.results.altitude': 'Altitude',
  'play.results.summitReached': 'SUMMIT REACHED',
  'play.results.summitShort': '{n} m to the summit',
  'play.results.reviewTitle': 'The full route',
  'play.results.reviewHint': 'Everything today’s pool accepted, rarest last.',
  'play.results.loadingAnswers': 'Unrolling the map…',
  'play.results.answersError': 'The map refused to unroll. Try again.',
  'play.results.share': 'Share result',
  'play.results.copied': 'Copied!',
  'play.results.copyFailed': 'Copy failed — select the text and copy manually.',
  'play.results.history': 'History',
  'play.results.backToQuestions': 'Review',
  'play.results.streak': 'Streak: {n}',
  'play.results.streak1': 'Streak: 1 day',
  'play.results.newRecord': 'New personal best!',

  // Share
  'share.headline': 'Soulspire',
  'share.score': '{n}/12000 m',
  'share.streak': 'streak {n}',
  'share.url': 'https://soulspire.game',

  // History page
  'history.title': 'Climbing history',
  'history.subtitle': 'Every climb you completed on this device.',
  'history.streak': 'Streak',
  'history.streakDays': '{n} days',
  'history.streakDay': '1 day',
  'history.summits': 'Summits',
  'history.best': 'Best day',
  'history.bestMeters': '{n} m',
  'history.empty.title': 'No climbs yet',
  'history.empty.body': 'Your summits will be carved here once you complete your first climb.',
  'history.empty.cta': 'Play today’s climb',
  'history.meters': 'm',
  'history.completed': 'Completed',

  // About page
  'about.title': 'About Soulspire',
  'about.intro': 'Soulspire is a daily rarity quiz: seven questions, thirty seconds each, identical for everyone, every day.',
  'about.howTitle': 'How rarity works',
  'about.howBody': 'Every Deadlock hero, item, place, figure and creature in our dataset has a fixed obscurity tier from 1 (everyone knows it) to 7 (Patron-level obscure). When you lock in an answer, the tier of the entity decides how many meters you gain — not luck, not speed. Only obscurity.',
  'about.tiersTitle': 'Tiers & altitude',
  'about.tiers.name': 'Tier',
  'about.tiers.meters': 'Meters',
  'about.summitLine': 'Reach 12000 m in total to summit. The theoretical maximum is 21000 m (7 × 3000).',
  'about.statusTitle': 'Legal note',
  'about.privacyLink': 'Read the privacy note',
  'about.dayNumber': 'Today is day {n} of the climb.',

  // Privacy page
  'privacy.title': 'Privacy at a glance',
  'privacy.updated': 'The full policy lives in the project repository (docs/PRIVACY.md). This page is the short version.',
  'privacy.s1.title': 'No accounts, no tracking',
  'privacy.s1.body': 'Soulspire has no login, no analytics, no ads and no third-party requests. We do not know who you are and we do not try to find out.',
  'privacy.s2.title': 'What stays on your device',
  'privacy.s2.body': 'With your consent, we keep four small entries in your browser’s localStorage: your choice about cookies, today’s climb progress, your history of completed climbs, and your language preference. Clearing your browser storage erases everything permanently.',
  'privacy.s3.title': 'What we collect anyway',
  'privacy.s3.body': 'When you finish a climb, the server receives an anonymous count: the date, your total altitude and which answers were accepted — no names, no IPs stored with it, no identifiers. It is used only to calibrate rarity scores in the future.',
  'privacy.s4.title': 'Your control',
  'privacy.s4.body': 'You can refuse consent and still play: the game works fully, nothing is stored between visits. You can change your mind any time from the cookie banner.',
  'privacy.back': 'Back to the mountain',

  // Footer
  'footer.status': 'Unofficial fan project. Not affiliated with or endorsed by Valve. Deadlock is a trademark of Valve Corporation. No Valve assets are used.',
  'footer.privacy': 'Privacy',

  // Language toggle
  'lang.toggle.label': 'Language',
  'lang.en': 'EN',
  'lang.it': 'IT',

  // Generic
  'generic.error': 'Error',
  'generic.retry': 'Retry',
  'generic.back': 'Back',
  'generic.close': 'Close',

  // Play — 30 s window mechanics (v2, appended)
  'play.guess': 'Guess',
  'play.checking': 'Checking…',
  'play.notAccepted': 'Not accepted — try again.',
  'play.suggestionAccept': 'Use {name}',
  'play.timeUpTitle': 'Time’s up',
  'play.timeUpSub': 'Nothing locked — 0 m. Next question coming up…',
  'play.answerLocked': 'Answer locked',
  'play.tier': 'Tier',
  'play.nextHint': 'Press Next to continue — or let the clock run out.',
  'play.attemptsLabel': 'Your attempts',
  'play.moreAttempts': '+{n} more',
  'play.youTried': 'You tried:',
  'play.missed': 'Missed',
  'play.current': 'Current',
  'play.unanswered': 'Unanswered',

  // Play — interactive tower
  'play.tower.label': 'Climb progress',
  'play.tower.kicker': 'Your climb',
  'play.tower.final': 'Final altitude',
  'play.tower.summit': 'Summit',
  'play.tower.hint': 'Answer to rise. The rarer the answer, the higher you climb.',
  'play.tower.lockedHint': '+{n} m locked — press Next or let the clock run.',
  'play.tower.finalHint': 'Your run is locked in. Review the route below.',
  'play.tower.aria': 'Altitude {n} of {summit} meters.',
};

const it: Dict = {
  'brand': 'SOULSPIRE',
  'nav.play': 'Gioca',
  'nav.history': 'Storia',
  'nav.about': 'Info',
  'nav.skipToContent': 'Vai al contenuto',

  // Consent banner
  'consent.title': 'Una parola sui cookie',
  'consent.body': 'Soulspire non usa cookie né tracker. Solo con il tuo permesso salva nel browser progressi, storia e lingua — nulla lascia il tuo dispositivo.',
  'consent.showDetails': 'Cosa viene salvato esattamente?',
  'consent.hideDetails': 'Nascondi dettagli',
  'consent.detail1': 'consent — la scelta stessa',
  'consent.detail2': 'progress — la scalata di oggi in corso',
  'consent.detail3': 'history + lingua — partite passate e preferenza EN/IT',
  'consent.accept': 'Consenti',
  'consent.decline': 'No, grazie',
  'consent.policy': 'Leggi l’informativa',

  'home.eyebrow': 'Sfida giornaliera',
  'home.title': 'SOULSPIRE',
  'home.subtitle': 'La scalata quotidiana di Deadlock. Sette domande, trenta secondi ciascuna — più la risposta è rara, più sali in alto.',
  'home.playCta': 'Gioca la scalata di oggi',
  'home.how.title': 'Come funziona',
  'home.how.step1.title': 'Rispondi',
  'home.how.step1.body': 'Sette domande quotidiane su Deadlock. Hai 30 secondi per ogni risposta.',
  'home.how.step2.title': 'Scala',
  'home.how.step2.body': 'Più rara è la tua risposta, più in alto sali nella torre.',
  'home.how.step3.title': 'Sfida gli altri',
  'home.how.step3.body': 'Completa la scalata del giorno e confronta i tuoi risultati con gli altri giocatori.',
  'home.tiers.title': 'Livelli di rarità',
  'home.tiers.caption': 'Metri guadagnati per livello',
  'home.day': 'Giorno',
  'home.loading': 'Lettura della montagna…',
  'home.error': 'La montagna tace in questo momento. Riprova tra poco.',

  'play.question': 'Domanda',
  'play.of': 'di',
  'play.timeLeft': 'tempo rimasto',
  'play.seconds': 's',
  'play.placeholder': 'Scrivi la risposta…',
  'play.submit': 'Blocca',
  'play.skip': 'Salta',
  'play.submitting': 'Blocco in corso…',
  'play.pool': 'risposte nel pool',

  'play.correct': 'Corretto!',
  'play.wrong': 'Non è su questa montagna.',
  'play.suggestionPrefix': 'Intendevi',
  'play.timeout': 'Tempo scaduto! La parete è proseguita senza di te.',
  'play.skipped': 'Saltata — nessun metro guadagnato.',
  'play.metersGained': '+{n} m',
  'play.next': 'Avanti',
  'play.seeResults': 'Vedi i risultati',
  'play.consentHint': 'Abilita i cookie nel banner per conservare la scalata se esci.',

  'play.results.title': 'La scalata è finita',
  'play.results.altitude': 'Altitudine',
  'play.results.summitReached': 'VETTA RAGGIUNTA',
  'play.results.summitShort': '{n} m alla vetta',
  'play.results.reviewTitle': 'La via completa',
  'play.results.reviewHint': 'Tutto ciò che il pool di oggi accetta, dal più raro in su.',
  'play.results.loadingAnswers': 'Spiego la mappa…',
  'play.results.answersError': 'La mappa non vuole spiegarsi. Riprova.',
  'play.results.share': 'Condividi',
  'play.results.copied': 'Copiato!',
  'play.results.copyFailed': 'Copia non riuscita — seleziona il testo e copia a mano.',
  'play.results.history': 'Storia',
  'play.results.backToQuestions': 'Ripasso',
  'play.results.streak': 'Serie: {n}',
  'play.results.streak1': 'Serie: 1 giorno',
  'play.results.newRecord': 'Nuovo record personale!',

  'share.headline': 'Soulspire',
  'share.score': '{n}/12000 m',
  'share.streak': 'serie {n}',
  'share.url': 'https://soulspire.game',

  'history.title': 'Storia delle scalate',
  'history.subtitle': 'Ogni scalata completata su questo dispositivo.',
  'history.streak': 'Serie',
  'history.streakDays': '{n} giorni',
  'history.streakDay': '1 giorno',
  'history.summits': 'Vette',
  'history.best': 'Giornata migliore',
  'history.bestMeters': '{n} m',
  'history.empty.title': 'Ancora nessuna scalata',
  'history.empty.body': 'Le tue vitte saranno incise qui quando completerai la prima scalata.',
  'history.empty.cta': 'Gioca la scalata di oggi',
  'history.meters': 'm',
  'history.completed': 'Completata',

  'about.title': 'Info su Soulspire',
  'about.intro': 'Soulspire è un quiz quotidiano sulla rarità: sette domande, trenta secondi ciascuna, identiche per tutti, ogni giorno.',
  'about.howTitle': 'Come funziona la rarità',
  'about.howBody': 'Ogni eroe, oggetto, luogo, figura e creatura di Deadlock nel nostro dataset ha un livello di oscurità fisso da 1 (lo conoscono tutti) a 7 (oscurità da Patron). Quando blocchi una risposta, è il livello dell’entità a decidere quanti metri guadagni — non la fortuna, non la velocità. Solo l’oscurità.',
  'about.tiersTitle': 'Livelli e altitudine',
  'about.tiers.name': 'Livello',
  'about.tiers.meters': 'Metri',
  'about.summitLine': 'Raggiungi 12000 m totali per la vetta. Il massimo teorico è 21000 m (7 × 3000).',
  'about.statusTitle': 'Nota legale',
  'about.privacyLink': 'Leggi la nota privacy',
  'about.dayNumber': 'Oggi è il giorno {n} della scalata.',

  'privacy.title': 'Privacy in breve',
  'privacy.updated': 'La policy completa è nel repository del progetto (docs/PRIVACY.md). Questa pagina è la versione breve.',
  'privacy.s1.title': 'Niente account, niente tracciamento',
  'privacy.s1.body': 'Soulspire non ha login, analytics, pubblicità né richieste a terze parti. Non sappiamo chi sei e non proviamo a scoprirlo.',
  'privacy.s2.title': 'Cosa resta sul tuo dispositivo',
  'privacy.s2.body': 'Con il tuo consenso conserviamo quattro piccole voci nel localStorage del browser: la scelta sui cookie, i progressi della scalata di oggi, la storia delle scalate completate e la preferenza lingua. Cancellando lo storage del browser tutto viene eliminato per sempre.',
  'privacy.s3.title': 'Cosa raccogliamo comunque',
  'privacy.s3.body': 'Quando completi una scalata il server riceve un conteggio anonimo: la data, l’altitudine totale e quali risposte sono state accettate — nessun nome, nessun IP associato, nessun identificativo. Serve solo per calibrare la rarità in futuro.',
  'privacy.s4.title': 'Il tuo controllo',
  'privacy.s4.body': 'Puoi rifiutare il consenso e giocare lo stesso: il gioco funziona interamente, ma nulla viene salvato tra le visite. Puoi cambiare idea in qualsiasi momento dal banner dei cookie.',
  'privacy.back': 'Torna alla montagna',

  'footer.status': 'Progetto fan non ufficiale. Non affiliato a né approvato da Valve. Deadlock è un marchio di Valve Corporation. Nessuna risorsa Valve è utilizzata.',
  'footer.privacy': 'Privacy',

  'lang.toggle.label': 'Lingua',
  'lang.en': 'EN',
  'lang.it': 'IT',

  'generic.error': 'Errore',
  'generic.retry': 'Riprova',
  'generic.back': 'Indietro',
  'generic.close': 'Chiudi',

  // Play — 30 s window mechanics (v2, appended)
  'play.guess': 'Indovina',
  'play.checking': 'Verifica…',
  'play.notAccepted': 'Non accettata — riprova.',
  'play.suggestionAccept': 'Usa {name}',
  'play.timeUpTitle': 'Tempo scaduto',
  'play.timeUpSub': 'Nessuna risposta bloccata — 0 m. Prossima domanda in arrivo…',
  'play.answerLocked': 'Risposta bloccata',
  'play.tier': 'Livello',
  'play.nextHint': 'Premi Avanti per continuare — oppure lascia scadere il tempo.',
  'play.attemptsLabel': 'I tuoi tentativi',
  'play.moreAttempts': '+{n} altri',
  'play.youTried': 'Hai provato:',
  'play.missed': 'Mancata',
  'play.current': 'In corso',
  'play.unanswered': 'Senza risposta',

  // Play — interactive tower
  'play.tower.label': 'Progresso della scalata',
  'play.tower.kicker': 'La tua scalata',
  'play.tower.final': 'Altitudine finale',
  'play.tower.summit': 'Vetta',
  'play.tower.hint': 'Rispondi per salire. Più rara è la risposta, più in alto arrivi.',
  'play.tower.lockedHint': '+{n} m bloccati — premi Avanti o lascia scorrere il tempo.',
  'play.tower.finalHint': 'La scalata è conclusa. Ripassa il percorso qui sotto.',
  'play.tower.aria': 'Altitudine {n} su {summit} metri.',
};

const dicts: Record<Lang, Dict> = { en, it };

/** Translate a key for the given language, falling back to English then the key itself. */
export function translate(lang: Lang, key: string, params?: Record<string, string | number>): string {
  const raw = dicts[lang][key] ?? dicts['en'][key] ?? key;
  if (!params) return raw;
  return raw.replace(/\{(\w+)\}/g, (m, p1: string) =>
    Object.prototype.hasOwnProperty.call(params, p1) ? String(params[p1]) : m,
  );
}

/** All keys present in every dictionary (used to keep coverage honest). */
export const I18N_KEYS: readonly string[] = Object.keys(en);
