/*
  Steward: content for Module 1, turned into data.
  Source: "Steward content.md", version 0.1, 17 December 2026.

  Every item keeps the status tag from the content file:
    "verified-text"  [VERIFIED-TEXT]  wording checked against Quran.com / sunnah.com
    "to-verify"      [TO VERIFY]      reference only: the app shows "Text pending"
    "draft-wording"  [DRAFT-WORDING]  written by us, needs scholar review
    "not-watched"    [NOT WATCHED]    video or article, only title and description seen
    "proposed"       [PROPOSED]       design idea, not yet approved

  reviewed: true is the only thing that removes the "Awaiting scholar review"
  badge. Nothing in this file is reviewed yet, so every item is false.

  Do not add wording here that is not in the content file.
*/
(function () {
  'use strict';

  const V = 'verified-text';
  const TV = 'to-verify';
  const D = 'draft-wording';
  const NW = 'not-watched';
  const P = 'proposed';

  // A Quran verse. text is null when the wording has not been checked.
  function quran(ref, text, status, extra) {
    return Object.assign({ kind: 'quran', ref: ref, text: text || null, status: status, reviewed: false }, extra || {});
  }
  // A hadith.
  function hadith(ref, text, status, extra) {
    return Object.assign({ kind: 'hadith', ref: ref, text: text || null, status: status, reviewed: false }, extra || {});
  }
  // A note (our wording, a tafsir remark, a summary).
  function note(text, status, extra) {
    return Object.assign({ kind: 'note', text: text, status: status, reviewed: false }, extra || {});
  }
  // A video, paper or transcript. links: [{ url, label }]. Empty links = "Link pending".
  function media(creator, title, links, extra) {
    return Object.assign({ kind: 'media', creator: creator, title: title, links: links || [], status: NW, reviewed: false }, extra || {});
  }
  // One of the seven tricks, shown as a side note (tricks 5 to 7).
  function trick(n, text, source, status) {
    return { kind: 'trick', trick: n, text: text, source: source, status: status, reviewed: false };
  }

  // ---------- Shared items ----------

  const Q_91_7_10 = quran('91:7-10',
    'And [by] the soul and He who proportioned it And inspired it [with discernment of] its wickedness and its righteousness, He has succeeded who purifies it, And he has failed who instills it [with corruption].',
    V, { translation: 'Sahih International' });

  const Q_12_53 = quran('12:53',
    'And I do not acquit myself. Indeed, the soul is a persistent enjoiner of evil, except those upon which my Lord has mercy. Indeed, my Lord is Forgiving and Merciful.',
    V, { translation: 'Sahih International' });

  const Q_7_23 = quran('7:23',
    'They said, "Our Lord, we have wronged ourselves, and if You do not forgive us and have mercy upon us, we will surely be among the losers."',
    V, { translation: 'Sahih International' });

  const H_BUKHARI_1 = hadith('Bukhari 1',
    'The reward of deeds depends upon the intentions and every person will get the reward according to what he has intended.',
    V);

  // ---------- Videos and articles (section 12) ----------

  const VID = {
    holdingAccountable: media('Omar Suleiman', "Holding Ourselves Accountable (Qur'anic Reflections, ep. 2)", [
      { url: 'https://yaqeeninstitute.org/watch/series/quranic-reflections/holding-ourselves-accountable-quranic-reflections-episode-2', label: 'Watch on Yaqeen Institute' },
      { url: 'https://youtu.be/oxknplMJliI', label: 'Watch on YouTube' }
    ]),
    changeDesires: media('Omar Suleiman', 'How To Change Your Desires (khutbah)', [
      { url: 'https://yaqeeninstitute.org/watch/khutbah/how-to-change-your-desires-khutbah', label: 'Watch on Yaqeen Institute' },
      { url: 'https://youtu.be/n6InYrXsyaA', label: 'Watch on YouTube' }
    ], { about: 'The nafs has desire so you can channel it into passion for good things, and scholars speak of disciplining the self, not negating it.' }),
    overcomingDesires: media('Omar Suleiman', 'Overcoming Desires and Difficulties, Part 2', [
      { url: 'https://yaqeeninstitute.org/watch/series/understanding-my-journey-a-quranic-view/overcoming-desires-and-difficulties-part-2-understanding-my-journey-a-quranic-view', label: 'Watch on Yaqeen Institute' },
      { url: 'https://youtu.be/2JkBUL8u1DM', label: 'Watch on YouTube' }
    ]),
    expulsionKhutbah: media('Omar Suleiman', 'Khutbah on the expulsion of Adam from Jannah and how the believer finds the way back', [], { site: 'Yaqeen Institute' }),
    patience: media('Yaser Birjas', '20 Techniques to Master Patience, Part 2', [
      { url: 'https://yaqeeninstitute.org/watch/series/late-night-talk/20-techniques-to-master-patience-part-2-late-night-talk', label: 'Watch on Yaqeen Institute' },
      { url: 'https://youtu.be/VwzKsEbcM4k', label: 'Watch on YouTube' }
    ], { about: "Ibn al-Qayyim's techniques, with the line that the strength training is not happening to your nafs." }),
    roadToReturn: media('Yahya Ibrahim', "Road to Return, ep. 13: Shaytan's 6-Step Plan", [
      { url: 'https://yaqeeninstitute.org/watch/series/road-to-return/ep-13-shaytans-6-step-plan-road-to-return', label: 'Watch on Yaqeen Institute' },
      { url: 'https://youtu.be/yJnZuJuoC0E', label: 'Watch on YouTube' }
    ]),
    qadhiDua: media('Yasir Qadhi', "Du'a of Adam and du'a of Shaytan", [], { site: 'MuslimCentral' }),
    heartMatters: media('Yasir Qadhi', 'Heart Matters: Purification of the Soul', [
      { url: 'https://islamicity.org/82263/heart-matters-series-purification-of-the-soul/', label: 'Watch on IslamiCity' }
    ]),
    storyNightWhisper: media('Nouman Ali Khan', 'Story Night: Whisper (parts 1 to 3)', [
      { url: 'https://celiktafsir.net/2022/05/18/story-night-whisper-part-1', label: 'Read transcript, part 1 (celiktafsir.net)' },
      { url: 'https://celiktafsir.net/2022/05/18/story-night-whisper-part-3', label: 'Read transcript, part 3 (celiktafsir.net)' }
    ], { site: 'Bayyinah', videoPending: true }),
    ropeYouIn: media('Nouman Ali Khan', 'How Shaytan Will Rope You In (khutbah)', [], { site: 'Bayyinah' }),
    nakStoryOfAdam: media('Nouman Ali Khan', 'Story of Adam AS', [
      { url: 'https://muslimcentral.com/nouman-ali-khan-story-of-adam-as', label: 'Watch on MuslimCentral' }
    ], { about: 'Corrects the common idea that Allah got angry and punished Adam by sending him to the earth.' }),
    menkRepentance: media('Mufti Menk', 'The Story of Repentance of Prophet Adam (AS)', [
      { url: 'https://muslimcentral.com/mufti-menk-the-story-of-repentance-of-prophet-adam-as', label: 'Watch on MuslimCentral' }
    ]),
    menkLesson: media('Mufti Menk', "A Lesson from Prophet Adam's Story", [
      { url: 'https://muslimcentral.com/mufti-menk-a-lesson-from-prophet-adams-story', label: 'Watch on MuslimCentral' }
    ]),
    belal: media('Belal Assaad', 'Tricks of the Shaitan', [
      { url: 'https://www.youtube.com/watch?v=JsIT-XIwPY8', label: 'Watch on YouTube' }
    ]),
    sevenTraps: media('Saif Morad', 'The Seven Traps of Shaitaan', [
      { url: 'https://muslimcentral.com/saif-morad-the-seven-traps-of-shaitaan-how-he-tries-to-get-us', label: 'Watch on MuslimCentral' }
    ]),
    dangerOfPride: media('Saif Morad', 'The Danger of Pride, How Iblis Shaitaan Ruined Himself', [
      { url: 'https://muslimcentral.com/saif-morad-the-danger-of-pride-how-iblis-shaitaan-ruined-himself-surah-albaqarah-3437', label: 'Watch on MuslimCentral' }
    ]),
    webb: media('Suhaib Webb', 'Seven steps of Shaytan (three doors: anger, desire, negligence)', [
      { url: 'https://virtualmosque.com/?p=23053', label: 'Read the transcript on Virtual Mosque' }
    ], { format: 'transcript' }),
    devilInDetails: media('Zohair Abdul-Rahman', 'Devil in the Details: An Analysis of the Dark Side of the Self', [
      { url: 'https://yaqeeninstitute.org/read/paper/devil-in-the-details-an-analysis-of-the-dark-side-of-the-self', label: 'Read on Yaqeen Institute' }
    ], { format: 'paper' }),
    maghraoui: media('Mokhtar Maghraoui', 'Purification of the Soul Series (Al-Madina Institute)', [
      { url: 'https://almadina.org/studio/videos/purification-of-the-soul-series', label: 'Watch on Al-Madina Institute' }
    ], { about: 'Practice: prayer and fasting episodes.' }),
    tarsin: media('Amjad Tarsin', "The Heart and Breaking Desires (on al-Ghazali's Ihya)", [
      { url: 'https://seekersguidance.org/show/renewing-religion/21-the-heart-and-breaking-desires-renewing-religion-ustadh-amjad-tarsin/', label: 'Listen on SeekersGuidance' }
    ])
  };

  // ---------- The seven tricks (section 4) ----------

  const TRICKS = [
    { n: 1, name: 'Disbelief and shirk (pride leading to rejecting Allah)', where: 'In the story: scene 2' },
    { n: 2, name: 'Innovation (reasoning against a command)', where: 'In the story: scene 2. Reading Iblis\'s "I am better" as this trick is interpretive. Scholar to confirm.' },
    { n: 3, name: 'Major sins', where: 'In the story: scene 7' },
    { n: 4, name: 'Minor sins, the small step', where: 'In the story: scene 4' },
    { n: 5, name: 'Busying you with permissible things that stop you doing something better', where: 'Not in the story: side note in scene 9' },
    { n: 6, name: 'Pulling you to a lesser good instead of a greater one', where: 'Not in the story: side note in scene 9' },
    { n: 7, name: 'Using other people (his helpers among humans and jinn) to harm or discredit you', where: 'Not in the story: side note in scene 9' }
  ];

  // ---------- Module 1 ----------

  const MODULE = {
    id: 'm1',
    title: 'The story of Adam and Shaytan',
    subtitle: 'The skill of self-control',
    path: ['Myself', 'Self-control'],
    goal: 'Remove the shackles of the lower self, then move towards something. Clear, then move.',
    skill: note('Purification (tazkiyah): learning to deal with the voice that stops every change.', D),
    whyFirst: 'It is the first story told about man, and the struggle begins in it.',
    coreIdea: 'The whole module is one story. Everything else (verses, hadith, videos, the practice) hangs on it as highlights inside a scene or as side notes beside it.',
    steps: ['Know him', 'Clear the noise', 'Train', 'Recover', 'Put him to work'],
    stepsNote: '"Him" is the lower self, the voice that says "later".',
    goalNote: 'The goal is not silence. The voice does not go away. The goal is that the voice no longer decides.',
    keyLines: [Q_91_7_10, Q_12_53],
    successNote: note('Meaning of "success" (falah) in 91:9: ultimate success with Allah, here and after. Not "success in anything".', D, { scholarToConfirm: true }),
    tricksNote: "From Ibn al-Qayyim's seven stages of Shaytan (checked against IslamQA answer 248749 and IslamWeb \"The eternal enemy II\"). Sources differ on the count (some say six, plus a last stage), so a scholar must settle it. Shaytan moves to the next stage only when the one before fails.",
    tricksStatus: D,
    further: [VID.heartMatters, VID.maghraoui, VID.tarsin]
  };

  // ---------- Nine scenes (section 5) ----------
  // action.type: 'write' | 'choose' | 'write-check' | 'prayer' | 'ladder'

  const SCENES = [
    {
      n: 1,
      title: 'Allah appoints a steward on the earth',
      story: 'Allah announces that He will place a steward (khalifah) on the earth.',
      verses: [quran('2:30', null, TV)],
      highlights: [],
      trains: 'Know him',
      trainsNote: 'He is a steward, not an owner. The voice wants him to forget that.',
      action: { text: 'Write one thing you are responsible for, in your own words.', status: D, type: 'write', label: 'One thing I am responsible for' },
      sideNotes: [
        note('The farm: animals are responsibilities, in three groups (Allah, myself, other people).', P)
      ]
    },
    {
      n: 2,
      title: 'Iblis refuses',
      story: 'The angels prostrate to Adam, all of them. Iblis does not. Asked what stopped him, he says he is better than Adam, made from fire, while Adam was made from clay.',
      verses: [
        quran('38:73', 'So the angels prostrated - all of them entirely.', V),
        quran('38:74', 'Except Iblees; he was arrogant and became among the disbelievers.', V),
        quran('38:75-76', '[Allah] said, "O Iblees, what prevented you from prostrating to that which I created with My hands? Were you arrogant [then], or were you [already] among the haughty?" He said, "I am better than him. You created me from fire and created him from clay."', V),
        quran('7:12', '[Allah] said, "What prevented you from prostrating when I commanded you?" [Satan] said, "I am better than him. You created me from fire and created him from clay."', V)
      ],
      highlights: [
        { trick: 1, label: 'pride leading to disbelief', quote: 'He was arrogant and became among the disbelievers.', status: V },
        { trick: 2, label: 'reasoning against a command', quote: 'I am better than him.', note: 'This reading is interpretive. Scholar to confirm.', status: D }
      ],
      trains: 'Know him',
      trainsNote: 'The first voice is pride and comparison.',
      action: { text: 'Write one excuse of the form "I\'m too…" or "I already…" that you use to avoid something you know you should do.', status: D, type: 'write', label: 'My excuse' },
      sideNotes: [
        note('Ibn Kathir\'s tafsir on 7:12 says the excuse "is worse than the crime itself" (as shown on Quran.com).', V, { source: 'Ibn Kathir, tafsir on 7:12' }),
        VID.dangerOfPride
      ]
    },
    {
      n: 3,
      title: 'His oath',
      story: 'Iblis asks for time and swears to come at human beings. He says he will come to them from before them, from behind them, from their right and from their left.',
      verses: [
        quran('7:14-17', null, TV),
        quran('7:27', 'Indeed, he sees you, he and his tribe, from where you do not see them.', V, { numberToCheck: true })
      ],
      highlights: [],
      trains: 'Know him',
      trainsNote: 'He attacks from every side, and he starts early.',
      action: {
        text: 'Pick the door that is most open for you: anger, desire, or negligence.', status: D, type: 'choose',
        label: 'The door most open for me', options: ['Anger', 'Desire', 'Negligence'],
        note: 'The three doors come from a lecture by Suhaib Webb.'
      },
      sideNotes: [
        Q_12_53,
        VID.webb,
        VID.devilInDetails
      ]
    },
    {
      n: 4,
      title: 'The command and the small step',
      story: 'Adam and his wife are told they may live in Paradise and eat from wherever they will, but not to approach one tree.',
      verses: [
        quran('7:19', 'And "O Adam, dwell, you and your wife, in Paradise and eat from wherever you will but do not approach this tree, lest you be among the wrongdoers."', V)
      ],
      highlights: [
        { trick: 4, label: 'the small step', quote: null, text: 'The warning is "do not approach", not only "do not eat".', status: D }
      ],
      trains: 'Clear the noise',
      trainsNote: 'The fight is won or lost at the approach.',
      action: { text: 'Name the small step that comes before your main weakness. (Not the sin: the step before it.)', status: D, type: 'write', label: 'The small step before it' },
      sideNotes: [
        hadith('Muslim 2822', 'The Paradise is surrounded by hardships and the Hell-Fire is surrounded by temptations.', V, { also: 'Bukhari 6487 has the same teaching.' }),
        quran('79:40-41', 'But as for he who feared the position of his Lord and prevented the soul from [unlawful] inclination, Then indeed, Paradise will be [his] refuge.', V, { translation: 'Sahih International' }),
        VID.overcomingDesires
      ]
    },
    {
      n: 5,
      title: 'The whisper',
      story: 'Shaytan whispers to them. He says their Lord did not forbid the tree except so that they would become angels or become of the immortal. He swears he is a sincere advisor. Then, to Adam: "Shall I direct you to the tree of eternity and possession that will not deteriorate?"',
      verses: [
        quran('7:20', 'But Satan whispered to them to make apparent to them that which was concealed from them of their private parts. He said, "Your Lord did not forbid you this tree except that you become angels or become of the immortal."', V),
        quran('7:21', 'And he swore [by Allah] to them, "Indeed, I am to you from among the sincere advisors."', V),
        quran('20:120', 'Then Satan whispered to him; he said, "O Adam, shall I direct you to the tree of eternity and possession that will not deteriorate?"', V)
      ],
      highlights: [
        { trick: null, label: 'The method', text: 'The voice sounds like a friend, and it offers what you already want.', status: D }
      ],
      trains: 'Know him, and Clear the noise',
      action: { text: 'Remove one thing that feeds the voice: one app, one place, or one person at one time of day.', status: D, type: 'write-check', label: 'What I will remove' },
      sideNotes: [
        hadith('Bukhari 5534', 'The example of a good pious companion and an evil one is that of a person carrying musk and another blowing a pair of bellows.', V),
        VID.storyNightWhisper,
        VID.ropeYouIn
      ]
    },
    {
      n: 6,
      title: 'Adam forgot, and had no determination',
      story: 'Allah had taken a promise from Adam. He forgot, and Allah found no determination in him.',
      verses: [
        quran('20:115', 'And We had already taken a promise from Adam before, but he forgot; and We found not in him determination.', V)
      ],
      highlights: [],
      trains: 'Train',
      trainsNote: 'The two things the skill needs are remembering and determination.',
      action: { text: 'Choose a fixed time that will remind you (the next prayer time).', status: D, type: 'prayer', label: 'The prayer that will remind me' },
      sideNotes: [
        hadith('Bukhari 6114', 'The strong is not the one who overcomes the people by his strength, but the strong is the one who controls himself while in anger.', V, { gloss: 'Strength means self-control.' }),
        hadith('Muslim 2664', 'A strong believer is better and is more lovable to Allah than a weak believer, and there is good in everyone…', V),
        VID.patience
      ]
    },
    {
      n: 7,
      title: 'The fall',
      story: 'He made them fall, through deception. They tasted the tree. Their Lord called to them: "Did I not forbid you from that tree and tell you that Satan is to you a clear enemy?"',
      verses: [
        quran('7:22', 'So he made them fall, through deception. And when they tasted of the tree, their private parts became apparent to them, and they began to fasten together over themselves from the leaves of Paradise. And their Lord called to them, "Did I not forbid you from that tree and tell you that Satan is to you a clear enemy?"', V),
        quran('20:121', 'And Adam and his wife ate of it, and their private parts became apparent to them, and they began to fasten over themselves from the leaves of Paradise. And Adam disobeyed his Lord and erred.', V)
      ],
      highlights: [
        { trick: 3, label: 'major sin', quote: null, status: D }
      ],
      trains: 'Know him',
      trainsNote: 'Notice what the voice promised and what it gave.',
      action: { text: 'Write what the voice promised the last time you gave in, and what you actually got.', status: D, type: 'write', label: 'What it promised, and what I got' },
      sideNotes: [
        quran('45:23', 'Have you seen he who has taken as his god his [own] desire, and Allah has sent him astray due to knowledge and has set a seal upon his hearing and his heart and put over his vision a veil? So who will guide him after Allah? Then will you not be reminded?', V),
        VID.storyNightWhisper
      ]
    },
    {
      n: 8,
      title: 'The way back',
      story: 'Adam and his wife say, "Our Lord, we have wronged ourselves, and if You do not forgive us and have mercy upon us, we will surely be among the losers." Then his Lord chose him, turned to him in forgiveness, and guided him. Iblis was asked and defended himself. Both disobeyed. The difference is how each answered.',
      verses: [
        Q_7_23,
        quran('20:122', 'Then his Lord chose him and turned to him in forgiveness and guided [him].', V)
      ],
      highlights: [
        { trick: null, label: 'The contrast', text: 'Adam admits. Iblis defends himself ("I am better than him", scene 2).', status: D }
      ],
      trains: 'Recover',
      action: { text: "Learn Adam's words (7:23). Write what you will do first after a slip, before you need it.", status: D, type: 'write', label: 'What I will do first after a slip' },
      sideNotes: [
        hadith('Tirmidhi 1987', 'Have Taqwa of Allah wherever you are, and follow an evil deed with a good one to wipe it out, and treat the people with good behavior.', V, { grade: 'Hasan; some copies Hasan Sahih' }),
        VID.qadhiDua,
        VID.expulsionKhutbah,
        VID.menkRepentance,
        VID.menkLesson,
        VID.roadToReturn,
        VID.nakStoryOfAdam
      ]
    },
    {
      n: 9,
      title: 'The enmity continues, and what to do with it',
      story: 'The struggle does not end with the story. It is the human condition. The way through is to put the self to work.',
      verses: [
        quran('2:36', null, TV, { about: 'The descent, and being enemies to one another.' }),
        quran('7:24', null, TV, { about: 'The descent, and being enemies to one another.' })
      ],
      highlights: [],
      trains: 'Put him to work',
      action: { text: 'Choose the practice. Go to the prayer ladder.', status: D, type: 'ladder', label: 'My practice' },
      sideNotes: [
        trick(5, 'Busying you with permissible things that stop you doing something better.', 'Yahya Ibrahim, Road to Return, ep. 13 (the example is hours lost to lawful things).', NW),
        trick(6, 'Pulling you to a lesser good instead of a greater one.', 'Ibn al-Qayyim as summarised on IslamWeb (summary).', V),
        trick(7, 'Using other people, his helpers among humans and jinn.', 'Ibn al-Qayyim as summarised on IslamWeb (summary).', V),
        Object.assign({}, Q_91_7_10, { gloss: 'He has succeeded who purifies it.' }),
        Object.assign({}, Q_12_53, { gloss: 'A humility check. Do not decide you have mastered it.' }),
        hadith('Tirmidhi 1621', 'The Mujahid is one who strives against his own soul.', V, { grade: 'Graded Sahih by Darussalam on sunnah.com' }),
        quran('59:19', 'And be not like those who forgot Allah, so He made them forget themselves. Those are the defiantly disobedient.', V),
        VID.changeDesires,
        VID.roadToReturn,
        VID.sevenTraps,
        VID.belal
      ]
    }
  ];

  // ---------- Section 6: after the story ----------

  const FRIEND = {
    title: 'After the story: how the friend works for you',
    body: [
      note('The self can become a friend. Appetite and anger are energy to be trained and aimed, not killed. A trained appetite becomes drive and love for his family. A trained anger becomes courage and firmness against wrong. This is the same energy as bravery and strength.', D,
        { scholarToConfirm: "The tradition behind this, including al-Ghazali's treatment of the faculties, needs a scholar's check." })
    ],
    humility: 'Keep the humility check from 12:53: the friend is supervised.',
    verse: Q_12_53
  };

  // ---------- Section 7: the prayer ladder ----------
  // Each row: where he is, and the action one rung up. All wording [DRAFT-WORDING].

  const LADDER = [
    { rung: 1, where: 'Not praying, or rarely', action: 'Pray the next prayer that falls due. Just that one.', anchor: 'When the next prayer time starts, stand up.', voice: '"Later." / "It won\'t matter."', reply: '"Later is the voice\'s word. Do this one now."', check: 'Did you pray the one prayer?', checkType: 'ynp' },
    { rung: 2, where: 'Praying one or two', action: 'Add one more prayer, the one you usually miss.', anchor: 'When that prayer time starts, stand up.', voice: '"You already do some."', reply: '"Some is a step, not the destination."', check: 'Did you pray the added prayer?', checkType: 'ynp' },
    { rung: 3, where: 'Praying three or four', action: 'Pray the missing one, so all five are prayed.', anchor: 'When the missing prayer time starts, stand up.', voice: '"Four is nearly all."', reply: '"Close is not done. Finish it."', check: 'Did you pray all five today?', checkType: 'ynp' },
    { rung: 4, where: 'All five, often late', action: 'Pray each one within its own time.', anchor: 'At the call to prayer, put the phone away and go.', voice: '"Just one more minute."', reply: '"The minute is the voice\'s. Go now."', check: 'How many did you pray within their time?', checkType: 'count' },
    { rung: 5, where: 'All five on time', action: 'Make one prayer slower and understand one thing you say in it.', anchor: 'Choose one prayer to be your slow one.', voice: '"You\'ve got this down."', reply: '"Mastered is the voice again. Check your presence."', check: 'Where was your mind in your slow prayer?', checkType: 'line', quality: true },
    { rung: 6, where: 'Presence, and starting to love it', action: 'Add sunnah prayers, then the night prayer.', anchor: 'Pick one sunnah prayer to add this week.', voice: '"Enough is enough."', reply: '"Love asks for a little more."', check: 'Did you add it?', checkType: 'ynp', lineQuestion: 'How did it feel?', quality: true }
  ];
  const LADDER_STATUS = D;

  // ---------- Section 8: baseline, diary, weekly review ----------

  const BASELINE_QUESTIONS = {
    prayerToday: 'How do you handle prayer today?',
    rung: 'Which describes you best?',
    voice: 'What does the voice say to you when you are about to put it off?'
  };

  const DIARY_QUESTIONS = {
    done: 'Did you do it?',
    voice: 'What did the voice say?',
    noticed: 'What did you notice?',
    mind: 'Where was your mind?'
  };

  const INTENTION = {
    tapLabel: 'For Allah',
    weeklyQuestion: 'Who is this for?',
    source: H_BUKHARI_1,
    status: P
  };

  const WEEKLY = {
    video: VID.holdingAccountable,
    closing: note('A short remembrance or dua', TV, { pending: true }),
    basisRef: '59:18'
  };

  const SLIP = {
    verse: Q_7_23,
    nextStep: 'Do the next prayer that falls due.',
    line: note('A slip is one round lost, not failure. Every slip has a way back.', D)
  };

  const REWARD = {
    confirmation: note('Done. That was the voice losing one round.', D)
  };

  const PARTNER = {
    checkinTemplate: 'This week I did [n] of [target]. The voice said: [line]. I noticed: [line]. What did you notice about me?',
    status: D
  };

  const PRAYERS = [
    { id: 'fajr', name: 'Fajr' },
    { id: 'dhuhr', name: 'Dhuhr' },
    { id: 'asr', name: 'Asr' },
    { id: 'maghrib', name: 'Maghrib' },
    { id: 'isha', name: 'Isha' }
  ];

  const LIBRARY = [
    { id: 'start', title: 'Start here', items: [] },
    { id: 'allah', title: 'Allah', items: [] },
    { id: 'myself', title: 'Myself', items: [{ topic: 'Self-control', module: 'm1' }] },
    { id: 'others', title: 'Other people', items: [] }
  ];

  window.STEWARD_CONTENT = {
    version: '0.1',
    date: '17 December 2026',
    status: 'DRAFT. Nothing in this file has been reviewed by a scholar.',
    STATUS: { VERIFIED: V, TO_VERIFY: TV, DRAFT: D, NOT_WATCHED: NW, PROPOSED: P },
    MODULE: MODULE,
    TRICKS: TRICKS,
    SCENES: SCENES,
    FRIEND: FRIEND,
    LADDER: LADDER,
    LADDER_STATUS: LADDER_STATUS,
    BASELINE_QUESTIONS: BASELINE_QUESTIONS,
    DIARY_QUESTIONS: DIARY_QUESTIONS,
    INTENTION: INTENTION,
    WEEKLY: WEEKLY,
    SLIP: SLIP,
    REWARD: REWARD,
    PARTNER: PARTNER,
    PRAYERS: PRAYERS,
    LIBRARY: LIBRARY,
    VIDEOS: VID
  };
})();
