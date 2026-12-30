# QuickQuote Web
PWA statica per la creazione rapida di preventivi in italiano, progettata per iPhone. Nessuna libreria esterna o backend.

## Funzioni
- Listino modificabile con categorie, descrizione, prezzo netto e supplementi per servizio.
- Preventivi con dati cliente, quantità, supplementi, voci libere, sconto e IVA configurabile.
- Storico locale, modifica/duplicazione, PDF multipagina scaricabile e condivisione nativa ove supportata.
- Backup e ripristino JSON, icona personalizzata e offline dopo il primo caricamento online.
- Nessun catalogo fittizio inserito: i dati si compilano dall'app. Non pubblicare i file di backup o dati dei clienti.

## Pubblicazione su GitHub Pages
Caricare i file di questa cartella nella radice di un nuovo repository, poi abilitare Pages dalla branch principale e cartella root. L'app usa percorsi relativi (funziona anche sotto /quickquote/). Il repository contiene solo codice e icone; i dati inseriti sono salvati nel browser via localStorage. La pagina pubblica è accessibile a tutti, ciascun browser ha i propri dati; non c'è autenticazione né sincronizzazione tra dispositivi. Esportare con regolarità backup JSON e conservarli privatamente. Non caricare preventivi o backup nel repository. La cancellazione dei dati del sito può eliminare l'archivio.

## iPhone
Aprire il link HTTPS in Safari, Condividi > Aggiungi alla schermata Home. Aprire l'app mentre si è online per preparare la cache. I dati restano nel contesto del browser/installazione; usare backup/ripristino per trasferirli e verificare il flusso sul dispositivo. Usare l'opzione di condivisione del PDF oppure scaricarlo.

## Test locale
`python3 -m http.server 8765` dalla cartella, poi http://localhost:8765.
L'app non necessita di npm. Per modifiche successive cambiare la versione CACHE in sw.js.
