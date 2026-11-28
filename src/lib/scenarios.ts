/* Built-in practice cases used by the Coach (individual practice) and by AI-generated mock trials. */

export const PREDEFINED_SCENARIOS = {
  CRIMINAL: [
    {
      id: "crim_1",
      title: "State v. Olasunkanmi (2026)",
      stage: "CRIMINAL TRIAL STAGE",
      chargeSheet: "Allegations under Section 311 of the Criminal Code Act. Count 1: Culpable homicide. Count 2: Armed robbery on the High Street.",
      witnessStatement: 'Deposition of Sgt. Miller: "I arrived at exactly 22:15 hours. The suspect was already restrained by the night watchman. I observed blood on the suspect\'s outer garment. When questioned, the suspect immediately stated, \'I didn\'t touch him.\'"'
    },
    {
      id: "crim_2",
      title: "State v. Jenkins (2026)",
      stage: "BAIL HEARING",
      chargeSheet: "Count 1: Grand Larceny. Count 2: Evading Arrest. The defendant allegedly stole $45,000 in bearer bonds.",
      witnessStatement: 'Affidavit of Flight Risk: "The defendant was found at the international terminal with a one-way ticket to a non-extradition jurisdiction. We request bail be denied."'
    }
  ],
  CIVIL: [
    {
      id: "civ_1",
      title: "TechCorp v. Smith (2026)",
      stage: "CIVIL INJUNCTION HEARING",
      chargeSheet: "Breach of Non-Compete Agreement and Misappropriation of Trade Secrets. Plaintiff seeks immediate injunctive relief.",
      witnessStatement: 'Affidavit of HR Director: "Mr. Smith downloaded 40GB of proprietary source code the night before tendering his resignation to join our direct competitor. We request an immediate halt to his employment."'
    },
    {
      id: "civ_2",
      title: "Estate of Davis v. Horizon Medical",
      stage: "MEDICAL MALPRACTICE TRIAL",
      chargeSheet: "Wrongful death arising from gross negligence during routine appendectomy on August 14th.",
      witnessStatement: 'Expert Testimony - Dr. Aris: "The surgical team completely ignored the patient\'s clearly documented allergy to the administered anesthetic, leading to anaphylactic shock."'
    }
  ],
  HYBRID: [
    {
      id: "hyb_1",
      title: "City of New Port v. Industrial Chem",
      stage: "REGULATORY & TORT ACTION",
      chargeSheet: "Civil suit for environmental damages and statutory criminal negligence for unauthorized dumping of toxic waste in municipal waterways.",
      witnessStatement: 'EPA Inspector Log: "At 04:00 hours, we observed the facility actively bypassing the filtration unit and discharging raw toxic effluent directly into the river..."'
    }
  ],
  ARBITRATION: [
    {
      id: "arb_1",
      title: "Zenon Logistics Ltd v. Atlas Petroleum Plc",
      stage: "ARBITRAL HEARING",
      chargeSheet: "Statement of Claim under Clause 18 (Arbitration Clause) of the 2024 Haulage Agreement. The Claimant seeks N480 million for unpaid freight invoices and damages for wrongful termination. The Respondent counterclaims for losses caused by late deliveries.",
      witnessStatement: 'Witness Statement of the Claimant\'s Operations Manager: "Every delivery was signed for at the Respondent\'s depot. No complaint about lateness was ever raised until after we issued the final invoice."'
    },
    {
      id: "arb_2",
      title: "Halcyon Builders Ltd v. Lagoon Estates Ltd",
      stage: "PRELIMINARY OBJECTION ON JURISDICTION",
      chargeSheet: "The Respondent challenges the tribunal's jurisdiction, alleging that the arbitration clause in the construction contract was never signed. The Claimant asks the tribunal to rule that it is competent to hear the dispute over N1.2 billion in unpaid progress payments.",
      witnessStatement: 'Affidavit of the Claimant\'s Managing Director: "Both parties performed the contract for 14 months and exchanged emails expressly referring any dispute to arbitration under Clause 22."'
    }
  ]
};

export type CaseNature = keyof typeof PREDEFINED_SCENARIOS;

export const CASE_NATURE_DESCRIPTIONS: Record<CaseNature, string> = {
  CRIMINAL: "State v. Suspect - Statutory infractions, homicide, robbery.",
  CIVIL: "Private disputes - Breach of contract, torts, injunctions.",
  HYBRID: "Parallel actions - Tortious claims mixed with statutory negligence.",
  ARBITRATION: "Private tribunal - Commercial disputes decided by an arbitral panel.",
};
