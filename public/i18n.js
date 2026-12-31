'use strict';
/* All text, in English and Bangla. {x} parts are filled in by t(). */
const TEXT = {
  en: {
    title: 'Palashi', tagline: 'Who will betray the Nawab?', yourName: 'Your name', create: 'Create a room', join: 'Join room', roomCode: 'Room code',
    or: 'or join your friends', returnTo: 'Return to room {code}', rules: 'How to play', langBtn: 'বাংলা', joinTitle: 'Join room {code}', otherRoom: 'Back to start',
    lobby: 'Room', share: 'Share invitation', copied: 'Link copied', copyFail: 'Copy this link: {url}', scan: 'Scan to join', shareText: 'Join my Palashi game. Room code {code}',
    players: 'Players', seatHint: 'Seats go clockwise. The next person in the list sits on the left.', addBot: 'Add computer player', shuffleSeats: 'Shuffle seats', you: 'you', host: 'host', bot: 'computer', offline: 'offline', autoOn: 'computer playing',
    needMore: 'Need {n} more to start', watching: 'Watching: {names}', up: 'Move {name} up', down: 'Move {name} down', removeP: 'Remove {name}',
    sidesLine: '{n} players: {a} Nawab, {b} EIC',
    powers: 'Character powers', powersHint: 'Mir Madan and Mir Jafar are always in the game. Tap a card to add its power.', powersHintGuest: 'The host chooses these.',
    eicSlots: 'EIC power cards: {a} of {b}', withPower: 'Power on', noPower: 'Power off', helps_n: 'Helps the Nawab', helps_e: 'Helps the EIC', ghasetiHint: 'Ghaseti Begum’s power only matters when Mohan Lal’s power is on too.',
    spyVariant: 'Spy variant', spyHint: 'After chapters 2, 3 and 4 a spy secretly checks one player’s loyalty. Best with 7 or more players.',
    timer: 'Time limit', timerOff: 'None', timerHint: 'When time runs out, the gamemaster decides.', secs: '{n}s', mins: '{n} min',
    start: 'Start the game', waitHost: 'Waiting for the host to start.', leave: 'Leave room', leaveSure: 'Leave this room?', leaveGame: 'The computer will play for you until you come back.', stay: 'Stay',
    chapter: 'Chapter {n}', menu: 'Menu', chat: 'Chat', history: 'History', myCard: 'My card', sound: 'Sounds', voice: 'Gamemaster voice', on: 'On', off: 'Off', backLobby: 'End game and return to lobby', backLobbySure: 'End this game for everyone?', endGame: 'End game', cancel: 'Cancel', close: 'Close',
    voiceHint: 'Turn on for one phone when you sit in the same room.', noVoice: 'This device has no voice for this language.',
    rejected: 'Rejected teams', rejectedAria: '{n} of 5 teams rejected in this chapter',
    night: 'The night before Palashi', skip: 'Skip', hold: 'Press and hold to look', holdHint: 'Make sure nobody can see your screen.', ready: 'I’m ready', readyCount: '{a} of {b} ready', waitReady: 'Waiting for {names}', lookFirst: 'Look at your card first',
    side_n: 'Nawab', side_e: 'East India Company', sideShort_e: 'EIC', youAre: 'You are {name}',
    i_eic: 'These players are EIC:', i_eicRay: 'Ray Durlabh is hidden from you.', i_mates: 'Your EIC allies:', i_matesUmi: 'Umichand is also EIC, but you don’t know who that is.', i_madanOne: 'Mir Madan is:', i_madanTwo: 'One of these is Mir Madan. The other is Ghaseti Begum:', i_alone: 'You are EIC, but you don’t know your allies and they don’t know you.', i_none: 'You know nothing yet. Watch and listen.',
    goal_n: 'Win three chapters. Always play Success.', goal_e: 'Win three chapters by betrayal, and stay hidden.',
    proposeMe: 'You are Senapati. Choose {n} players.', proposeMeHint: 'Tap players at the table. You may choose yourself.', proposeOther: '{name} is Senapati and is choosing {n} players.', discuss: 'Talk it over: who can be trusted?', confirmTeam: 'Propose this team', pickMore: 'Choose {n} more', lastTry: 'Last chance: if this team is rejected, the EIC wins the game.',
    voteTitle: 'Do you accept this team?', voteYes: 'Yes', voteNo: 'No', voted: '{a} of {b} have voted', voteChange: 'You can change your vote until everyone has voted.', teamIs: 'Team: {names}',
    approved: 'Team accepted', refused: 'Team rejected', voteCount: '{y} yes, {n} no', nextSenapati: 'The Senapati marker passes to {name}.', cont: 'Continue',
    questMe: 'Choose your chapter card', questMeHint: 'Nobody will see which card you played.', questOther: 'The team is choosing its cards.', success: 'Success', betray: 'Betrayal', playCard: 'Play face down', played: '{a} of {b} cards played', donePlay: 'Your card is on the table.', needTwo: 'The EIC needs 2 betrayals in this chapter.',
    chapterN: 'Nawab wins chapter {n}', chapterE: 'EIC wins chapter {n}', fails: '{n} betrayal', failsMany: '{n} betrayals', failsNone: 'No betrayal', oneNotEnough: '1 betrayal, but 2 were needed',
    spyMe: 'You are the spy. Whose loyalty will you check?', spyMeHint: 'Only you will see the answer. You can tell the truth about it, or lie.', spyOther: '{name} is the spy and is choosing someone to check.', spyConfirm: 'Check {name}', spyPick: 'Choose a player', spySaw: '{by} checked {target}’s loyalty.', spyLoyal: '{name} is loyal to:', spyNext: '{name} is the next spy.', spyBadge: 'Spy', spyWas: 'was spy',
    assTitleJ: 'Find Mir Madan', assJ: 'The Nawab has won three chapters. Name Mir Madan and the EIC still wins.', assE: 'Tap the player you think is Mir Madan. Mir Jafar decides.', assN: 'The Nawab has won three chapters, but Mir Jafar has one last guess. Say nothing.', assConfirm: 'Name {name} as Mir Madan', assPick: 'Choose a player', eicTalk: 'EIC talk', eicTalkHint: 'Only the EIC can read this until the game ends.',
    winN: 'The Nawab wins', winE: 'The East India Company wins', r_chapters: 'The EIC won three chapters.', r_rejected: 'Five teams in a row were rejected.', r_found: 'Mir Jafar found Mir Madan: {name}.', r_missed: 'Mir Jafar named {name}, who was not Mir Madan.', everyone: 'Who was who', again: 'Play again', toLobby: 'Change settings', waitAgain: 'Waiting for the host to start another game.', tally: 'Games won: Nawab {n}, EIC {e}', chaptersT: 'Chapters',
    chatPh: 'Write a message', send: 'Send', noChat: 'No messages yet.', noHistory: 'Nothing has happened yet.', h_try: 'Team {a}', h_sen: 'Senapati: {name}', h_team: 'Team: {names}', h_yes: 'Yes: {names}', h_no: 'No: {names}', nobody: 'nobody',
    note: 'Your private note', noteHint: 'Only you can see this.', note_0: 'None', note_n: 'Trust', note_q: 'Unsure', note_e: 'Suspect', st_teams: 'Teams joined: {names}', st_none: 'Has not been on a team yet.', letBot: 'Let the computer play for {name}', giveBack: 'Give control back to {name}', away: '{name} is offline.',
    spectator: 'You are watching. You will get a seat in the next game.', reconnect: 'Reconnecting…', kicked: 'The host removed you from the room.', yourTurn: 'Your turn', seatTeam: 'on the team', seatSen: 'Senapati', seatVoted: 'has voted',
    e_needName: 'Enter your name first.', e_noRoom: 'No room has that code. Check it and try again.', e_gone: 'That room has closed.', e_needPlayers: 'You need at least 5 players.', e_tooMany: 'The room is full.', e_tooManyEicPowers: 'Too many EIC powers for this number of players. Turn one off.', e_teamFull: 'The team is full. Tap a chosen player to remove them.', e_mustSucceed: 'You are on the Nawab’s side, so you must play Success.', e_busy: 'The server is full. Try again later.', e_other: 'That didn’t work. Try again.', e_code: 'Enter the 4-letter code.',
    v_chapter: 'Chapter {c}. {name} is Senapati. Choose {n} players.', v_vote: 'The team is {names}. Everyone, vote now.', v_ok: 'The team is accepted.', v_no: 'The team is rejected.', v_quest: 'Team, choose your cards in secret.', v_spy: '{name} is the spy. Choose a player to check.', v_ass: 'The Nawab has three chapters. EIC, show yourselves. Mir Jafar, find Mir Madan.',
  },
  bn: {
    title: 'পলাশী', tagline: 'নবাবের সাথে বিশ্বাসঘাতকতা করবে কে?', yourName: 'আপনার নাম', create: 'নতুন রুম খুলুন', join: 'রুমে ঢুকুন', roomCode: 'রুম কোড',
    or: 'অথবা বন্ধুদের রুমে যোগ দিন', returnTo: '{code} রুমে ফিরে যান', rules: 'খেলার নিয়ম', langBtn: 'English', joinTitle: '{code} রুমে যোগ দিন', otherRoom: 'শুরুতে ফিরুন',
    lobby: 'রুম', share: 'আমন্ত্রণ পাঠান', copied: 'লিংক কপি হয়েছে', copyFail: 'লিংকটি কপি করুন: {url}', scan: 'স্ক্যান করে যোগ দিন', shareText: 'আমার পলাশী খেলায় যোগ দাও। রুম কোড {code}',
    players: 'প্লেয়ার', seatHint: 'সবাই ঘড়ির কাঁটার দিকে বসে। তালিকার পরের জন বাম পাশে।', addBot: 'কম্পিউটার প্লেয়ার যোগ করুন', shuffleSeats: 'আসন এলোমেলো করুন', you: 'আপনি', host: 'হোস্ট', bot: 'কম্পিউটার', offline: 'অফলাইন', autoOn: 'কম্পিউটার খেলছে',
    needMore: 'শুরু করতে আরও {n} জন লাগবে', watching: 'দেখছেন: {names}', up: '{name}-কে উপরে নিন', down: '{name}-কে নিচে নিন', removeP: '{name}-কে বাদ দিন',
    sidesLine: '{n} জন প্লেয়ার: নবাব পক্ষ {a}, EIC পক্ষ {b}',
    powers: 'Character power', powersHint: 'মীর মদন ও মীর জাফর সব গেমেই থাকবে। power যোগ করতে কার্ডে চাপ দিন।', powersHintGuest: 'হোস্ট এগুলো ঠিক করবেন।',
    eicSlots: 'EIC power কার্ড: {b}টির মধ্যে {a}টি', withPower: 'power চালু', noPower: 'power বন্ধ', helps_n: 'নবাব পক্ষের সুবিধা', helps_e: 'EIC পক্ষের সুবিধা', ghasetiHint: 'মোহন লালের power চালু থাকলেই কেবল ঘষেটি বেগমের power কাজে লাগে।',
    spyVariant: 'গুপ্তচর variant', spyHint: '২য়, ৩য় ও ৪র্থ অধ্যায়ের পর গুপ্তচর গোপনে একজনের আনুগত্য যাচাই করে। ৭ বা তার বেশি প্লেয়ারে বেশি জমে।',
    timer: 'সময়সীমা', timerOff: 'নেই', timerHint: 'সময় শেষ হলে গেমমাস্টার সিদ্ধান্ত নেবে।', secs: '{n} সে.', mins: '{n} মি.',
    start: 'খেলা শুরু করুন', waitHost: 'হোস্ট খেলা শুরু করার অপেক্ষায়।', leave: 'রুম ছাড়ুন', leaveSure: 'রুম ছেড়ে যাবেন?', leaveGame: 'আপনি না ফেরা পর্যন্ত কম্পিউটার আপনার হয়ে খেলবে।', stay: 'থাকুন',
    chapter: '{n} অধ্যায়', menu: 'মেনু', chat: 'আলোচনা', history: 'ইতিহাস', myCard: 'আমার কার্ড', sound: 'শব্দ', voice: 'গেমমাস্টারের কণ্ঠ', on: 'চালু', off: 'বন্ধ', backLobby: 'খেলা শেষ করে লবিতে ফিরুন', backLobbySure: 'সবার জন্য খেলা শেষ করবেন?', endGame: 'খেলা শেষ করুন', cancel: 'বাতিল', close: 'বন্ধ করুন',
    voiceHint: 'সবাই এক ঘরে বসলে একটি ফোনে চালু করুন।', noVoice: 'এই ডিভাইসে বাংলা কণ্ঠ নেই।',
    rejected: 'বাতিল দল', rejectedAria: 'এই অধ্যায়ে ৫টির মধ্যে {n}টি দল বাতিল',
    night: 'পলাশীর আগের রাত', skip: 'বাদ দিন', hold: 'দেখতে চেপে ধরে রাখুন', holdHint: 'কেউ যেন আপনার স্ক্রিন না দেখে।', ready: 'আমি প্রস্তুত', readyCount: '{b} জনের মধ্যে {a} জন প্রস্তুত', waitReady: 'অপেক্ষা: {names}', lookFirst: 'আগে নিজের কার্ড দেখুন',
    side_n: 'নবাব পক্ষ', side_e: 'ইস্ট ইন্ডিয়া কোম্পানি', sideShort_e: 'EIC', youAre: 'আপনি {name}',
    i_eic: 'এরা EIC পক্ষের:', i_eicRay: 'রায় দুর্লভ আপনার কাছে গোপন।', i_mates: 'আপনার EIC সঙ্গী:', i_matesUmi: 'উমিচাঁদও EIC, কিন্তু সে কে তা আপনি জানেন না।', i_madanOne: 'মীর মদন হলেন:', i_madanTwo: 'এদের একজন মীর মদন, অন্যজন ঘষেটি বেগম:', i_alone: 'আপনি EIC পক্ষের, কিন্তু সঙ্গীদের চেনেন না, তারাও আপনাকে চেনে না।', i_none: 'আপনি এখনও কিছু জানেন না। দেখুন ও শুনুন।',
    goal_n: 'তিনটি অধ্যায়ে জয়ী হোন। সব সময় সফল কার্ড খেলুন।', goal_e: 'বিশ্বাসঘাতকতা করে তিনটি অধ্যায় জিতুন, তবে ধরা পড়বেন না।',
    proposeMe: 'আপনি সেনাপতি। {n} জন বেছে নিন।', proposeMeHint: 'টেবিলে প্লেয়ারদের উপর চাপ দিন। নিজেকেও নিতে পারেন।', proposeOther: 'সেনাপতি {name} {n} জনের দল গঠন করছেন।', discuss: 'আলোচনা করুন: কাকে বিশ্বাস করা যায়?', confirmTeam: 'এই দল প্রস্তাব করুন', pickMore: 'আরও {n} জন বাছুন', lastTry: 'শেষ সুযোগ: এই দল বাতিল হলে EIC পক্ষ গেম জিতবে।',
    voteTitle: 'এই দল কি মেনে নেবেন?', voteYes: 'হ্যাঁ', voteNo: 'না', voted: '{b} জনের মধ্যে {a} জন ভোট দিয়েছেন', voteChange: 'সবার ভোট শেষ না হওয়া পর্যন্ত ভোট বদলাতে পারবেন।', teamIs: 'দল: {names}',
    approved: 'দল গঠন সফল', refused: 'দল গঠন ব্যর্থ', voteCount: 'হ্যাঁ {y}, না {n}', nextSenapati: 'নতুন সেনাপতি হবেন {name}।', cont: 'এগিয়ে যান',
    questMe: 'আপনার অধ্যায় কার্ড বাছুন', questMeHint: 'আপনি কোন কার্ড খেললেন তা কেউ জানবে না।', questOther: 'দলের সদস্যরা কার্ড বাছছেন।', success: 'সফল', betray: 'বিশ্বাসঘাতক', playCard: 'উল্টো করে খেলুন', played: '{b}টির মধ্যে {a}টি কার্ড খেলা হয়েছে', donePlay: 'আপনার কার্ড টেবিলে আছে।', needTwo: 'এই অধ্যায়ে EIC পক্ষের ২টি বিশ্বাসঘাতক কার্ড লাগবে।',
    chapterN: '{n} অধ্যায়ে নবাব পক্ষ জয়ী', chapterE: '{n} অধ্যায়ে EIC পক্ষ জয়ী', fails: '{n}টি বিশ্বাসঘাতক কার্ড', failsMany: '{n}টি বিশ্বাসঘাতক কার্ড', failsNone: 'কোনো বিশ্বাসঘাতকতা হয়নি', oneNotEnough: '১টি বিশ্বাসঘাতক কার্ড, কিন্তু ২টি লাগত',
    spyMe: 'আপনি গুপ্তচর। কার আনুগত্য যাচাই করবেন?', spyMeHint: 'উত্তর শুধু আপনিই দেখবেন। এ নিয়ে সত্য বা মিথ্যা যা খুশি বলতে পারেন।', spyOther: 'গুপ্তচর {name} একজনকে বেছে নিচ্ছেন।', spyConfirm: '{name}-কে যাচাই করুন', spyPick: 'একজন প্লেয়ার বাছুন', spySaw: '{by} গোপনে {target}-এর আনুগত্য যাচাই করেছেন।', spyLoyal: '{name} যে পক্ষের অনুগত:', spyNext: 'পরবর্তী গুপ্তচর {name}।', spyBadge: 'গুপ্তচর', spyWas: 'গুপ্তচর ছিলেন',
    assTitleJ: 'মীর মদনকে চিহ্নিত করুন', assJ: 'নবাব পক্ষ তিনটি অধ্যায় জিতেছে। মীর মদনকে চিহ্নিত করতে পারলে EIC পক্ষই জয়ী হবে।', assE: 'যাকে মীর মদন মনে হয় তার উপর চাপ দিন। সিদ্ধান্ত মীর জাফরের।', assN: 'নবাব পক্ষ তিনটি অধ্যায় জিতেছে, কিন্তু মীর জাফরের একটি শেষ সুযোগ আছে। কিছু বলবেন না।', assConfirm: '{name}-ই মীর মদন', assPick: 'একজন প্লেয়ার বাছুন', eicTalk: 'EIC আলোচনা', eicTalkHint: 'গেম শেষ হওয়া পর্যন্ত শুধু EIC পক্ষ এটি পড়তে পারবে।',
    winN: 'নবাব পক্ষ জয়ী', winE: 'ইস্ট ইন্ডিয়া কোম্পানি জয়ী', r_chapters: 'EIC পক্ষ তিনটি অধ্যায় জিতেছে।', r_rejected: 'পরপর ৫টি দল গঠন ব্যর্থ হয়েছে।', r_found: 'মীর জাফর মীর মদনকে চিনে ফেলেছে: {name}।', r_missed: 'মীর জাফর {name}-কে চিহ্নিত করেছে, কিন্তু সে মীর মদন নয়।', everyone: 'কে কোন চরিত্রে ছিলেন', again: 'আবার খেলুন', toLobby: 'সেটিংস বদলান', waitAgain: 'হোস্ট নতুন খেলা শুরু করার অপেক্ষায়।', tally: 'গেম জয়: নবাব {n}, EIC {e}', chaptersT: 'অধ্যায়',
    chatPh: 'বার্তা লিখুন', send: 'পাঠান', noChat: 'এখনও কোনো বার্তা নেই।', noHistory: 'এখনও কিছু ঘটেনি।', h_try: 'দল {a}', h_sen: 'সেনাপতি: {name}', h_team: 'দল: {names}', h_yes: 'হ্যাঁ: {names}', h_no: 'না: {names}', nobody: 'কেউ না',
    note: 'আপনার গোপন নোট', noteHint: 'শুধু আপনিই এটি দেখতে পান।', note_0: 'নেই', note_n: 'বিশ্বস্ত', note_q: 'অনিশ্চিত', note_e: 'সন্দেহ', st_teams: 'যে দলে ছিলেন: {names}', st_none: 'এখনও কোনো দলে ছিলেন না।', letBot: '{name}-এর হয়ে কম্পিউটার খেলুক', giveBack: '{name}-কে নিয়ন্ত্রণ ফিরিয়ে দিন', away: '{name} অফলাইনে আছেন।',
    spectator: 'আপনি খেলা দেখছেন। পরের খেলায় আসন পাবেন।', reconnect: 'আবার সংযোগ করা হচ্ছে…', kicked: 'হোস্ট আপনাকে রুম থেকে বাদ দিয়েছেন।', yourTurn: 'আপনার পালা', seatTeam: 'দলে আছেন', seatSen: 'সেনাপতি', seatVoted: 'ভোট দিয়েছেন',
    e_needName: 'আগে আপনার নাম লিখুন।', e_noRoom: 'এই কোডের কোনো রুম নেই। কোডটি আবার দেখুন।', e_gone: 'রুমটি বন্ধ হয়ে গেছে।', e_needPlayers: 'কমপক্ষে ৫ জন প্লেয়ার লাগবে।', e_tooMany: 'রুমে আর জায়গা নেই।', e_tooManyEicPowers: 'এত জন প্লেয়ারে এতগুলো EIC power রাখা যাবে না। একটি বন্ধ করুন।', e_teamFull: 'দল পূর্ণ। কাউকে বাদ দিতে তার উপর চাপ দিন।', e_mustSucceed: 'আপনি নবাব পক্ষের, তাই সফল কার্ডই খেলতে হবে।', e_busy: 'সার্ভারে জায়গা নেই। পরে চেষ্টা করুন।', e_other: 'কাজটি হয়নি। আবার চেষ্টা করুন।', e_code: '৪ অক্ষরের কোড লিখুন।',
    v_chapter: '{c} অধ্যায়। সেনাপতি {name}। {n} জন বেছে নিন।', v_vote: 'দলে আছেন {names}। সবাই ভোট দিন।', v_ok: 'দল গঠন সফল।', v_no: 'দল গঠন ব্যর্থ।', v_quest: 'দলের সবাই গোপনে কার্ড বাছুন।', v_spy: 'গুপ্তচর {name}, একজনকে বেছে নিন।', v_ass: 'নবাব পক্ষ তিনটি অধ্যায় জিতেছে। মীর জাফর, মীর মদনকে চিহ্নিত করো।',
  },
};

const CHARS = {
  siraj: { en: 'Nawab Siraj-ud-Daulah', bn: 'নবাব সিরাজ-উদ-দৌলা' },
  mohanlal: { en: 'Mohan Lal', bn: 'মোহন লাল', p: { en: 'Knows who Mir Madan is from the start.', bn: 'শুরু থেকেই মীর মদন সম্পর্কে অবগত থাকবে।' }, helps: 'n' },
  lutfunnisa: { en: 'Lutfunnisa Begum', bn: 'লুৎফুন্নিসা বেগম' },
  debusi: { en: 'De Bussy', bn: 'ডেবুসি' },
  stfre: { en: 'St. Frais', bn: 'সেন্ট ফ্রে' },
  mirmadan: { en: 'Mir Madan', bn: 'মীর মদন', p: { en: 'Knows the EIC players. Must stay hidden from Mir Jafar.', bn: 'EIC পক্ষের প্লেয়ারদের সম্পর্কে অবগত থাকবে। মীর জাফরের কাছ থেকে গোপন থাকতে হবে।' } },
  mirjafar: { en: 'Mir Jafar', bn: 'মীর জাফর', p: { en: 'If the Nawab wins three chapters, he gets one guess at Mir Madan.', bn: 'নবাব পক্ষ জয়ী হলে মীর মদনকে চিহ্নিত করার সুযোগ পাবে।' } },
  raydurlabh: { en: 'Ray Durlabh', bn: 'রায় দুর্লভ', p: { en: 'Mir Madan does not know about him.', bn: 'মীর মদন এই চরিত্র সম্পর্কে অবগত থাকবে না।' }, helps: 'e' },
  umichand: { en: 'Umichand', bn: 'উমিচাঁদ', p: { en: 'Does not know the other EIC players, and they don’t know him.', bn: 'EIC পক্ষের অন্য প্লেয়ারদের সম্পর্কে অবগত নয়, তারাও তাকে চেনে না।' }, helps: 'n' },
  ghaseti: { en: 'Ghaseti Begum', bn: 'ঘষেটি বেগম', p: { en: 'Appears to Mohan Lal as Mir Madan.', bn: 'মোহন লালের কাছে নিজেকে মীর মদন হিসেবে প্রকাশ করবে।' }, helps: 'e' },
};
const ORD_BN = ['', '১ম', '২য়', '৩য়', '৪র্থ', '৫ম'];

/** The gamemaster's night script from the rulebook, adjusted to the powers in play. */
function nightScript(lang, p) {
  const L = [];
  const add = (en, bn) => L.push(lang === 'bn' ? bn : en);
  add('Everyone, close your eyes and hold your fists out in front of you.', 'সকলে চোখ বন্ধ কর এবং নিজ হাত মুষ্টিবদ্ধ করে নিজের সামনে আনো।');
  if (p.umichand) add('East India Company, except Umichand: open your eyes and see each other.', 'ইস্ট ইন্ডিয়া কোম্পানি পক্ষ, উমিচাঁদ ছাড়া - চোখ খুলো এবং একে অপরকে দেখে নাও।');
  else add('East India Company: open your eyes and see each other.', 'ইস্ট ইন্ডিয়া কোম্পানি পক্ষ চোখ খুলো এবং একে অপরকে দেখে নাও।');
  add('East India Company, close your eyes.', 'ইস্ট ইন্ডিয়া কোম্পানি পক্ষ চোখ বন্ধ করো।');
  if (p.raydurlabh) add('Eyes closed. East India Company, except Ray Durlabh: raise your thumbs.', 'চোখ বন্ধ অবস্থায়, ইস্ট ইন্ডিয়া কোম্পানি পক্ষ, রায় দুর্লভ ছাড়া - বৃদ্ধা আঙ্গুল উঠাও।');
  else add('East India Company, eyes closed: raise your thumbs.', 'ইস্ট ইন্ডিয়া কোম্পানি পক্ষ চোখ বন্ধ অবস্থায় বৃদ্ধা আঙ্গুল উঠাও।');
  add('Mir Madan: open your eyes and see the East India Company.', 'মীর মদন, চোখ খুলো এবং ইস্ট ইন্ডিয়া কোম্পানি পক্ষের সবাইকে দেখে নাও।');
  add('Mir Madan, close your eyes.', 'মীর মদন, চোখ বন্ধ করো।');
  add('East India Company, lower your thumbs.', 'ইস্ট ইন্ডিয়া কোম্পানি পক্ষ বৃদ্ধা আঙ্গুল গুটিয়ে নাও।');
  add('Everyone keeps their eyes closed and their fists out.', 'সকলের চোখ বন্ধ থাকবে এবং হাত সামনে মুষ্টিবদ্ধ অবস্থায় থাকবে।');
  if (p.mohanlal) {
    if (p.ghaseti) {
      add('Mir Madan and Ghaseti Begum: raise your thumbs so Mohan Lal can see you.', 'মীর মদন ও ঘষেটি বেগম - বৃদ্ধা আঙ্গুল উঠাও যাতে মোহন লাল তোমাদের দেখে নিতে পারে।');
      add('Mohan Lal: open your eyes and see Mir Madan and Ghaseti Begum.', 'মোহন লাল, চোখ খুলো এবং মীর মদন ও ঘষেটি বেগমকে দেখে নাও।');
      add('Mir Madan and Ghaseti Begum, lower your thumbs.', 'মীর মদন ও ঘষেটি বেগম - বৃদ্ধা আঙ্গুল গুটিয়ে নাও।');
    } else {
      add('Mir Madan: raise your thumb so Mohan Lal can see you.', 'মীর মদন - বৃদ্ধা আঙ্গুল উঠাও যাতে মোহন লাল তোমাকে দেখে নিতে পারে।');
      add('Mohan Lal: open your eyes and see Mir Madan.', 'মোহন লাল, চোখ খুলো এবং মীর মদনকে দেখে নাও।');
      add('Mir Madan, lower your thumb.', 'মীর মদন - বৃদ্ধা আঙ্গুল গুটিয়ে নাও।');
    }
    add('Mohan Lal, close your eyes.', 'মোহন লাল, চোখ বন্ধ কর।');
    add('Everyone keeps their eyes closed and their fists out.', 'সকলের চোখ বন্ধ থাকবে এবং হাত সামনে মুষ্টিবদ্ধ অবস্থায় থাকবে।');
  }
  add('Everyone, open your eyes.', 'সকলে চোখ খুলো।');
  return L;
}

/** The rulebook, as HTML. */
const RULES = {
  en: `
<h3>In short</h3>
<p>Palashi is a social deduction game for 5 to 10 players. Everyone is secretly on one of two sides: Nawab Siraj-ud-Daulah, or the East India Company (EIC). The game lasts up to five chapters. The Nawab’s side tries to win each chapter; the EIC tries to win by betrayal.</p>
<p>If the EIC wins three chapters, it wins the game. If the Nawab wins three, Mir Jafar gets one last chance: if he can name Mir Madan, the EIC wins after all.</p>
<p>You may tell the truth or lie as much as you like. You may never show anyone your character card or discuss its art.</p>
<h3>Sides</h3><img src="/img/ref_sides.webp" alt="Reference card: players per side"><div class="tbl">%SIDES%</div>
<p>Mir Madan and Mir Jafar are in every game and are included in these numbers. Green seal: Nawab. Red seal: EIC.</p>
<h3>The night</h3><p>Before the first chapter, the EIC players learn who each other are, and Mir Madan learns who the EIC players are. The gamemaster shows each player this in secret.</p>
<h3>Building a team</h3><p>One random player starts as Senapati. The Senapati chooses the number of players shown below, with or without themselves. After discussion everyone votes in secret, Senapati included, and all votes are revealed together.</p>
<img src="/img/ref_team.webp" alt="Reference card: team size per chapter"><div class="tbl">%TEAMS%</div>
<p>More yes than no: the team goes on. A tie or more no: the player on the left becomes Senapati and builds a new team. <b>If five teams in a row are rejected in the same chapter, the EIC wins the game.</b></p>
<h3>The chapter</h3><p>Each team member plays one card face down: Success or Betrayal. The cards are shuffled and turned over. All Success: the Nawab wins the chapter. Even one Betrayal: the EIC wins it.</p>
<p>The Nawab’s side must play Success. The EIC may play either.</p>
<p><b>* With 7 or more players, the EIC needs at least 2 Betrayal cards in chapter 4, and only in chapter 4.</b></p>
<p>The map card is turned green or red, and the player on the left becomes Senapati for the next chapter.</p>
<h3>The end</h3><p>If the Nawab wins three chapters, the EIC players reveal themselves and talk. The Nawab’s characters stay hidden. Mir Jafar then names one player. If that is Mir Madan, the EIC wins. If not, the Nawab wins.</p>
<h3>Extra powers</h3><p>These can be added in any combination:</p>
<ul><li><b>Mohan Lal</b> knows Mir Madan and can help protect him. Helps the Nawab.</li><li><b>Ray Durlabh</b> is unknown to Mir Madan. Helps the EIC.</li><li><b>Umichand</b> does not know the EIC, and the EIC does not know him. Helps the Nawab.</li><li><b>Ghaseti Begum</b> appears to Mohan Lal as Mir Madan. Helps the EIC.</li></ul>
<h3>Spy variant</h3><p>The player on the right of the first Senapati is the first spy. Everyone knows who the spy is. Right after chapter 2, the spy chooses a player and secretly sees which side they are loyal to. The spy may say anything about it, true or false.</p>
<p>The checked player becomes the next spy, and checks someone after chapter 3. A third spy does the same after chapter 4. <b>A spy cannot check anyone who has already been a spy.</b> Best with 7 or more players. It mostly helps the Nawab.</p>
<h3>In this online version</h3><p>The server deals, shuffles, counts and keeps secrets. If someone leaves, the host can let the computer play for them. With a time limit on, a missing vote counts as no, and a missing chapter card counts as Success.</p>`,
  bn: `
<h3>সারসংক্ষেপ</h3>
<p>পলাশী ৫ থেকে ১০ জনের একটি Social Deduction গেম। প্লেয়াররা গোপনে দুই পক্ষে বিভক্ত: নবাব সিরাজ-উদ-দৌলা এবং ইস্ট ইন্ডিয়া কোম্পানি (EIC)। গেমটি সর্বোচ্চ পাঁচটি অধ্যায়ে চলে। নবাব পক্ষ প্রতিটি অধ্যায়ে জয়লাভ করতে চায়, আর EIC পক্ষ জিততে চায় বিশ্বাসঘাতকতার মাধ্যমে।</p>
<p>EIC পক্ষ তিনটি অধ্যায় জিতলে তারাই গেমে জয়ী। নবাব পক্ষ তিনটি অধ্যায় জিতলেও মীর জাফর একটি শেষ সুযোগ পাবে: মীর মদনকে চিহ্নিত করতে পারলে EIC পক্ষই জয়ী হবে।</p>
<p>সত্য-মিথ্যা যা খুশি বলা যাবে। তবে গেমের কোনো পর্যায়েই নিজের character কার্ড কাউকে দেখানো বা কার্ডের আর্ট নিয়ে আলোচনা করা যাবে না।</p>
<h3>পক্ষ বণ্টন</h3><img src="/img/ref_sides.webp" alt="Reference কার্ড: প্লেয়ার বণ্টন"><div class="tbl">%SIDES%</div>
<p>মীর মদন ও মীর জাফর প্রত্যেক গেমেই থাকবে এবং এই সংখ্যার মধ্যেই ধরা আছে। সবুজ সীল: নবাব পক্ষ। লাল সীল: EIC পক্ষ।</p>
<h3>গেমের আগের রাত</h3><p>প্রথম অধ্যায়ের আগে EIC পক্ষের সবাই একে অপরকে চিনে নেয় এবং মীর মদন EIC পক্ষের সবাইকে চিনে নেয়। গেমমাস্টার প্রত্যেককে গোপনে এটি দেখাবে।</p>
<h3>দল গঠন</h3><p>একজন প্লেয়ার randomly সেনাপতি হবে। সেনাপতি ছক অনুযায়ী প্রয়োজনীয় সংখ্যক প্লেয়ার নিয়ে দল গঠন করবে; নিজেকে নেওয়া আবশ্যক নয়। আলোচনার পর সেনাপতিসহ সবাই গোপনে ভোট দিবে এবং সব ভোট একসাথে প্রকাশ হবে।</p>
<img src="/img/ref_team.webp" alt="Reference কার্ড: অধ্যায় অনুযায়ী দল গঠন"><div class="tbl">%TEAMS%</div>
<p>হ্যাঁ ভোট বেশি হলে দল গঠন সফল। ভোট সমান বা না ভোট বেশি হলে বাম পাশের জন নতুন সেনাপতি হয়ে আবার দল গঠন করবে। <b>একই অধ্যায়ে পরপর ৫টি দল গঠন সফল না হলে EIC পক্ষ গেমে জয়ী হবে।</b></p>
<h3>অধ্যায়</h3><p>দলের প্রত্যেকে একটি অধ্যায় কার্ড face-down খেলবে: সফল অথবা বিশ্বাসঘাতক। কার্ডগুলো shuffle করে সবার সামনে খোলা হবে। সব কার্ড সফল হলে নবাব পক্ষ অধ্যায়ে জয়ী। একটিও বিশ্বাসঘাতক কার্ড থাকলে EIC পক্ষ জয়ী।</p>
<p>নবাব পক্ষের প্লেয়ারদের অবশ্যই সফল কার্ড খেলতে হবে। EIC পক্ষ যেকোনোটি খেলতে পারবে।</p>
<p><b>* ৭ বা তার বেশি প্লেয়ার হলে ৪র্থ অধ্যায়ে (এবং শুধুমাত্র ৪র্থ অধ্যায়ে) EIC পক্ষের জয়ের জন্য সর্বনিম্ন ২টি বিশ্বাসঘাতক কার্ড লাগবে।</b></p>
<p>ম্যাপ কার্ডের সবুজ বা লাল দিক দিয়ে ফলাফল চিহ্নিত হবে এবং বাম পাশের জন পরের অধ্যায়ের সেনাপতি হবে।</p>
<h3>গেম শেষ</h3><p>নবাব পক্ষ তিনটি অধ্যায় জিতলে EIC পক্ষ নিজেদের প্রকাশ করে আলোচনা করবে। নবাব পক্ষের সবার চরিত্র গোপন থাকবে। এরপর মীর জাফর একজনকে মীর মদন হিসেবে চিহ্নিত করবে। সঠিক হলে EIC পক্ষ জয়ী, ভুল হলে নবাব পক্ষ চূড়ান্ত বিজয়ী।</p>
<h3>অতিরিক্ত power</h3><p>এগুলো যেকোনো combination-এ যোগ করা যাবে:</p>
<ul><li><b>মোহন লাল</b> মীর মদন সম্পর্কে অবগত থাকবে এবং তাকে রক্ষা করতে পারবে। নবাব পক্ষের সুবিধা।</li><li><b>রায় দুর্লভ</b> সম্পর্কে মীর মদন অবগত থাকবে না। EIC পক্ষের সুবিধা।</li><li><b>উমিচাঁদ</b> EIC পক্ষের কাউকে চেনে না, তারাও তাকে চেনে না। নবাব পক্ষের সুবিধা।</li><li><b>ঘষেটি বেগম</b> মোহন লালের কাছে নিজেকে মীর মদন হিসেবে প্রকাশ করবে। EIC পক্ষের সুবিধা।</li></ul>
<h3>গুপ্তচর variant</h3><p>প্রথম সেনাপতির ডান পাশের জন প্রথম গুপ্তচর। গুপ্তচর কে তা সবাই জানে। ২য় অধ্যায়ের ফলাফলের পরপরই গুপ্তচর একজনকে বেছে নিয়ে গোপনে দেখবে সে কোন পক্ষের অনুগত। এ নিয়ে সে সত্য-মিথ্যা যেকোনো কিছু বলতে পারবে।</p>
<p>যাকে যাচাই করা হলো সে-ই নতুন গুপ্তচর এবং ৩য় অধ্যায়ের শেষে আরেকজনকে যাচাই করবে। একইভাবে ৪র্থ অধ্যায়ের শেষে তৃতীয় গুপ্তচর। <b>একজন গুপ্তচর পূর্ববর্তী কোনো গুপ্তচরের আনুগত্য যাচাই করতে পারবে না।</b> ৭ বা তার বেশি প্লেয়ারে বেশি জমে। এটি মূলত নবাব পক্ষকে সাহায্য করে।</p>
<h3>এই অনলাইন সংস্করণে</h3><p>কার্ড বণ্টন, shuffle, গণনা ও গোপনীয়তা রক্ষা সার্ভারই করে। কেউ চলে গেলে হোস্ট তার হয়ে কম্পিউটারকে খেলতে দিতে পারেন। সময়সীমা থাকলে না-দেওয়া ভোট ‘না’ এবং না-খেলা অধ্যায় কার্ড ‘সফল’ ধরা হবে।</p>`,
};
