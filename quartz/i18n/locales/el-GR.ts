import { Translation } from "./definition"

export default {
  propertyDefaults: {
    title: "Χωρίς τίτλο",
    description: "Χωρίς περιγραφή",
  },
  components: {
    callout: {
      note: "Σημείωση",
      abstract: "Περίληψη",
      info: "Πληροφορία",
      todo: "Εκκρεμότητα",
      tip: "Συμβουλή",
      success: "Επιτυχία",
      question: "Ερώτηση",
      warning: "Προσοχή",
      failure: "Αποτυχία",
      danger: "Κίνδυνος",
      bug: "Σφάλμα",
      example: "Παράδειγμα",
      quote: "Παράθεση",
    },
    backlinks: {
      title: "Αναφέρεται σε",
      noBacklinksFound: "Καμία αναφορά ακόμα",
    },
    themeToggle: {
      lightMode: "Φωτεινό θέμα",
      darkMode: "Σκοτεινό θέμα",
    },
    readerMode: {
      title: "Ανάγνωση",
    },
    explorer: {
      title: "Περιεχόμενα",
    },
    footer: {
      createdWith: "Φτιαγμένο με",
    },
    graph: {
      title: "Χάρτης συνδέσεων",
    },
    recentNotes: {
      title: "Πρόσφατα",
      seeRemainingMore: ({ remaining }) => `Άλλα ${remaining} →`,
    },
    transcludes: {
      transcludeOf: ({ targetSlug }) => `Απόσπασμα από ${targetSlug}`,
      linkToOriginal: "Στο πρωτότυπο",
    },
    search: {
      title: "Αναζήτηση",
      searchBarPlaceholder: "Ψάξε κάτι",
    },
    tableOfContents: {
      title: "Σε αυτή τη σελίδα",
    },
    contentMeta: {
      readingTime: ({ minutes }) => `${minutes} λεπτά ανάγνωσης`,
    },
  },
  pages: {
    rss: {
      recentNotes: "Πρόσφατες σελίδες",
      lastFewNotes: ({ count }) => `Οι τελευταίες ${count} σελίδες`,
    },
    error: {
      title: "Δεν βρέθηκε",
      notFound: "Αυτή η σελίδα δεν υπάρχει ή δεν είναι δημόσια.",
      home: "Πίσω στην αρχική",
    },
    folderContent: {
      folder: "Φάκελος",
      itemsUnderFolder: ({ count }) =>
        count === 1 ? "1 σελίδα σε αυτόν τον φάκελο." : `${count} σελίδες σε αυτόν τον φάκελο.`,
    },
    tagContent: {
      tag: "Tag",
      tagIndex: "Όλα τα tags",
      itemsUnderTag: ({ count }) =>
        count === 1 ? "1 σελίδα με αυτό το tag." : `${count} σελίδες με αυτό το tag.`,
      showingFirst: ({ count }) => `Εμφανίζονται τα πρώτα ${count} tags.`,
      totalTags: ({ count }) => `Βρέθηκαν ${count} tags.`,
    },
  },
} as const satisfies Translation
