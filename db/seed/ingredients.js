/**
 * Curated ingredient names and aliases (source: saltsaver_curated).
 *
 * The display name is the one used on Indian labels; aliases cover INN / US
 * (USAN) names, old British spellings, abbreviations and salt-form spellings.
 * Only naming equivalences go here. This list says nothing about whether two
 * products are interchangeable: that is the matching engine's job.
 *
 * Alias tuple: [alias, type, saltForm?]
 *   type: 'inn' | 'indian' | 'usan' | 'abbreviation' | 'salt_form' | 'spelling' | 'other'
 *
 * Ingredients that are not listed still work: the importers create them as
 * needs_review and report them, so this list can grow from real import reports.
 */
export const CURATED_INGREDIENTS = [
  // Pain, fever, inflammation
  // Spelling slips and doubled names ("Paracetamol/Acetaminophen", "Lignocaine (Lidocaine)") as the PMBI list
  // writes them are aliases too, so a product never ends up under a second, misspelt ingredient.
  { name: 'Paracetamol', aliases: [['acetaminophen', 'usan'], ['pcm', 'abbreviation'], ['apap', 'abbreviation'], ['paracetamol acetaminophen', 'other']] },
  { name: 'Ibuprofen', aliases: [] },
  { name: 'Diclofenac', aliases: [] },
  { name: 'Aceclofenac', aliases: [] },
  { name: 'Nimesulide', aliases: [['nimesulid', 'spelling']] },
  { name: 'Thiocolchicoside', aliases: [['thiocholchicoside', 'spelling']] },
  { name: 'Methyl Salicylate', aliases: [['methylsalicylate', 'spelling']] },
  // Kept apart from Diclofenac: gels state the diethylamine salt, whose strength differs from the sodium salt's.
  { name: 'Diclofenac Diethylamine', aliases: [['diclofenac dithylamine', 'spelling']] },
  { name: 'Aspirin', aliases: [['acetylsalicylic acid', 'inn'], ['asa', 'abbreviation']] },

  // Diabetes
  { name: 'Metformin', aliases: [['metformin hcl', 'salt_form', 'hydrochloride'], ['metformin hydrochloride', 'salt_form', 'hydrochloride'], ['metformin hydrchloride', 'spelling', 'hydrochloride']] },
  { name: 'Glimepiride', aliases: [['glimipride', 'spelling']] },
  { name: 'Gliclazide', aliases: [] },
  { name: 'Glibenclamide', aliases: [['glyburide', 'usan']] },
  { name: 'Sitagliptin', aliases: [] },
  { name: 'Vildagliptin', aliases: [['vildaglipitin', 'spelling']] },
  { name: 'Teneligliptin', aliases: [] },
  { name: 'Voglibose', aliases: [] },
  { name: 'Pioglitazone', aliases: [] },

  // Heart and blood pressure
  { name: 'Amlodipine', aliases: [] },
  { name: 'Telmisartan', aliases: [] },
  { name: 'Losartan', aliases: [] },
  { name: 'Olmesartan', aliases: [['olmesartan medoxomil', 'salt_form', 'medoxomil']] },
  { name: 'Hydrochlorothiazide', aliases: [['hctz', 'abbreviation']] },
  { name: 'Chlorthalidone', aliases: [['chlortalidone', 'inn'], ['chlorthalidon', 'spelling']] },
  { name: 'Isosorbide Mononitrate', aliases: [['isosorbidemononitrate', 'spelling']] },
  { name: 'Metoprolol', aliases: [] },
  { name: 'Atenolol', aliases: [] },
  { name: 'Bisoprolol', aliases: [] },
  { name: 'Nebivolol', aliases: [] },
  { name: 'Ramipril', aliases: [] },
  { name: 'Enalapril', aliases: [] },
  { name: 'Furosemide', aliases: [['frusemide', 'indian']] },
  { name: 'Spironolactone', aliases: [] },
  { name: 'Atorvastatin', aliases: [] },
  { name: 'Rosuvastatin', aliases: [] },
  { name: 'Clopidogrel', aliases: [] },
  { name: 'Glyceryl Trinitrate', aliases: [['nitroglycerin', 'usan'], ['gtn', 'abbreviation']] },
  { name: 'Adrenaline', aliases: [['epinephrine', 'inn']] },
  { name: 'Noradrenaline', aliases: [['norepinephrine', 'inn']] },

  // Thyroid
  { name: 'Levothyroxine', aliases: [['thyroxine', 'indian'], ['l thyroxine', 'spelling'], ['levo thyroxine', 'spelling']] },

  // Stomach
  { name: 'Pantoprazole', aliases: [] },
  { name: 'Omeprazole', aliases: [] },
  { name: 'Esomeprazole', aliases: [] },
  { name: 'Rabeprazole', aliases: [] },
  { name: 'Ranitidine', aliases: [] },
  { name: 'Famotidine', aliases: [] },
  { name: 'Domperidone', aliases: [] },
  { name: 'Ondansetron', aliases: [] },
  { name: 'Dicyclomine', aliases: [['dicycloverine', 'inn']] },
  { name: 'Mesalazine', aliases: [['mesalamine', 'usan'], ['5-aminosalicylic acid', 'other'], ['5-asa', 'abbreviation']] },
  { name: 'Fluorouracil', aliases: [['5-fluorouracil', 'other'], ['5-fu', 'abbreviation']] },
  { name: 'Mercaptopurine', aliases: [['6-mercaptopurine', 'other'], ['6-mp', 'abbreviation']] },

  // Infections
  { name: 'Amoxycillin', aliases: [['amoxicillin', 'inn']] },
  {
    name: 'Clavulanic Acid',
    aliases: [
      ['potassium clavulanate', 'salt_form', 'potassium'],
      ['clavulanate potassium', 'salt_form', 'potassium'],
      ['potassium clavulanate diluted', 'salt_form', 'potassium'],
      ['clavulanate', 'other'],
    ],
  },
  { name: 'Azithromycin', aliases: [] },
  { name: 'Ciprofloxacin', aliases: [] },
  { name: 'Ofloxacin', aliases: [] },
  { name: 'Levofloxacin', aliases: [] },
  { name: 'Cefixime', aliases: [] },
  { name: 'Cefuroxime', aliases: [] },
  { name: 'Ceftriaxone', aliases: [] },
  { name: 'Cefpodoxime', aliases: [] },
  { name: 'Cephalexin', aliases: [['cefalexin', 'inn']] },
  { name: 'Doxycycline', aliases: [] },
  { name: 'Metronidazole', aliases: [] },
  { name: 'Rifampicin', aliases: [['rifampin', 'usan']] },
  { name: 'Isoniazid', aliases: [] },
  { name: 'Sulphamethoxazole', aliases: [['sulfamethoxazole', 'inn']] },
  { name: 'Trimethoprim', aliases: [] },
  { name: 'Albendazole', aliases: [] },
  { name: 'Ivermectin', aliases: [] },
  { name: 'Fluconazole', aliases: [] },
  { name: 'Clotrimazole', aliases: [] },

  // Mind and nerves
  { name: 'Duloxetine', aliases: [['duloxetin', 'spelling']] },
  { name: 'Paroxetine', aliases: [['paroxetin', 'spelling']] },
  // Escitalopram is sold in India only as the oxalate salt.
  { name: 'Escitalopram', aliases: [['escitalopram oxalate', 'salt_form', 'oxalate'], ['escitalopram oxelate', 'spelling', 'oxalate']] },
  { name: 'Flupentixol', aliases: [['flupentixole', 'spelling']] },
  { name: 'Dosulepin', aliases: [['dothiepin', 'indian'], ['dosulepin or dothiepin', 'other'], ['dosulepine or dothiepin', 'other'], ['dosulepin dothiepin', 'other']] },
  { name: 'Trihexyphenidyl', aliases: [['trihexiphenidyl', 'spelling']] },

  // Allergy and breathing
  { name: 'Cetirizine', aliases: [['cetrizine', 'spelling']] },
  { name: 'Levocetirizine', aliases: [['levocetrizine', 'spelling']] },
  { name: 'Fexofenadine', aliases: [] },
  { name: 'Chlorpheniramine', aliases: [['chlorphenamine', 'inn']] },
  { name: 'Montelukast', aliases: [] },
  { name: 'Salbutamol', aliases: [['albuterol', 'usan']] },
  { name: 'Etophylline', aliases: [['etophyllin', 'spelling']] },
  { name: 'Beclomethasone', aliases: [['beclometasone', 'inn']] },
  { name: 'Acetylcysteine', aliases: [['n acetylcysteine', 'other']] },
  { name: 'Budesonide', aliases: [] },
  { name: 'Formoterol', aliases: [['eformoterol', 'spelling']] },
  { name: 'Ipratropium', aliases: [] },
  { name: 'Prednisolone', aliases: [] },
  { name: 'Dexamethasone', aliases: [] },

  // Eye
  { name: 'Carboxymethylcellulose', aliases: [['carboxymethlycellulose', 'spelling']] },

  // Immune system
  { name: 'Cyclosporine', aliases: [['cyclosporin', 'spelling'], ['cyclosporin capulses', 'spelling']] },

  // Liver
  { name: 'L-Ornithine L-Aspartate', aliases: [['l ornithin l aspartate', 'spelling']] },

  // Local anaesthetic
  { name: 'Lignocaine', aliases: [['lidocaine', 'inn'], ['lignocaine lidocaine', 'other']] },

  // Vitamins and minerals
  { name: 'Calcium Carbonate', aliases: [] },
  { name: 'Cholecalciferol', aliases: [['vitamin d3', 'other'], ['vit d3', 'abbreviation']] },
  { name: 'Ascorbic Acid', aliases: [['vitamin c', 'other'], ['vit c', 'abbreviation']] },
  { name: 'Cyanocobalamin', aliases: [['vitamin b12', 'other'], ['vit b12', 'abbreviation'], ['cyanocobalamine', 'spelling']] },
  { name: 'Methylcobalamin', aliases: [['mecobalamin', 'inn']] },
  { name: 'Pyridoxine', aliases: [['vitamin b6', 'other']] },
  { name: 'Folic Acid', aliases: [] },
  { name: 'Ferrous Sulphate', aliases: [['ferrous sulfate', 'spelling']] },
  { name: 'Sodium Chloride', aliases: [['saline', 'other']] }, // "Saline Nasal Drops (Sodium Chloride ...)"
  { name: 'Potassium Chloride', aliases: [] },
  // Toothpastes. Both start with a salt word, so without an entry they are misread as "nitrate" and "monofluoro".
  { name: 'Potassium Nitrate', aliases: [] },
  { name: 'Sodium Monofluorophosphate', aliases: [['sodium monofluoro phosphate', 'spelling']] },
  { name: 'Levocarnitine', aliases: [['l carnitine', 'other']] }, // L-carnitine is levocarnitine
  { name: 'Ubidecarenone', aliases: [['coenzyme q10', 'other'], ['co enzyme q10', 'other']] },
  { name: 'L-Methylfolate', aliases: [['l methyl folate', 'spelling'], ['l methylfoate', 'spelling'], ['l methylfolate calcium vitamin b9', 'other', 'calcium']] },
];
