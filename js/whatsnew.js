/* GALEO — "What's new": a one-time screen after an update.

   It appears once, the first time the app opens on a new version, and lists every release the person hasn't
   seen yet (newest first). New users never see it: finishing onboarding marks the current version as seen.
   The last version seen is kept in the synced state (S.seenVersion), so reading it on one device counts for all.
   Me → the version number in "Your data" opens it again any time.

   To announce a release: bump VERSION (app.js) and CACHE (sw.js), then add an entry at the top of RELEASES.
   Write for the person using the app: what they can do now, in plain words. Kinds: new · improved · fixed. */

const RELEASES = [
  {
    v: '1.50.0', date: '2026-12-24',
    title: 'Every tab, one swipe',
    intro: 'Today, Train, Habits and Me now stand side by side.',
    items: [
      ['new', 'Swipe through the whole app', 'Slide your finger sideways to go from Today to Train, Habits and Me, and back.'],
      ['improved', 'A smoother slide', 'The next screen is painted before you touch it, and when you let go it keeps the speed of your finger.'],
    ],
  },
  {
    v: '1.49.0', date: '2026-12-24',
    title: 'Lighter and closer',
    intro: 'Changing screens no longer builds them again, and Train is one swipe away.',
    items: [
      ['new', 'Swipe between Today and Train', 'Slide your finger sideways and the other screen comes with it. The menu below works as always.'],
      ['improved', 'Screens that stay ready', 'Today, Train, Habits and Me keep their place while you look at another one, so changing between them is faster.'],
      ['new', 'Close the cards you don\'t need', 'Tap the small arrow of a card and only its title stays. Tap again and it is all back.'],
      ['fixed', 'Clean habit maps', 'The specks over the small maps in Habits should be gone, and checking a habit no longer throws confetti.'],
      ['new', 'Google, without leaving the app', 'With the newest Android app, you choose your Google account in a window over Galeo.'],
      ['new', 'Widgets that follow your phone', 'Settings → Widgets → Customize has a new tone, Auto: light by day, black in dark mode. It needs the newest Android app.'],
    ],
  },
  {
    v: '1.48.0', date: '2026-12-24',
    title: 'Your days, alive',
    intro: 'A new way to see your habits, a new welcome and one Galeo.',
    items: [
      ['new', 'Habits at a glance', 'Today shows a ring for each habit, and your last two weeks stand below as capsules. Tap a day to go to it, or a ring to open that habit.'],
      ['improved', 'Your widgets, inside the app', 'Heat maps now wear the glass and the color of each habit, like on your home screen.'],
      ['new', 'A welcome that listens', 'It draws what stopped you before, and lets you change the ending. You also build your first habits widget and check off day one.'],
      ['fixed', 'Clock and battery in white', 'With the phone in light mode, the icons at the top were black on black.'],
    ],
  },
  {
    v: '1.47.0', date: '2026-12-24',
    title: 'Your habits, in your order',
    intro: 'Arrange your habits the way your day goes, and meet a new welcome.',
    items: [
      ['new', 'Put your habits in order', 'Tap the two arrows above your habits, or hold a habit, and drag each one into place. Today, Habits and your widgets follow the same order.'],
      ['improved', 'Today stays still', 'A checked habit keeps its place in the list. If you have more than six, the next ones appear when those are done.'],
      ['new', 'A new welcome', 'New people now meet Galeo with their hands: they let days pass, do a rep and try on the helmets before the first workout.'],
      ['improved', 'A new sign-in screen', 'It shows what your account keeps: your training and your habits.'],
    ],
  },
  {
    v: '1.46.0', date: '2026-12-22',
    title: 'Training and habits, nothing else',
    intro: 'Galeo now puts all its attention on your training and your habits.',
    items: [
      ['improved', 'Any amount keeps the streak', 'Your goal is 3 liters and you drank 1? The day counts for your streak. The whole goal still earns the XP and the perfect day.'],
      ['improved', 'Percentages tell how much', 'That liter of 3 counts as 33% in your statistics, not as a full day. Your past days are counted again the same way, so some numbers may go down.'],
      ['fixed', 'Habits of a few times a week', 'Doing your 3 days out of 3 a week now counts as the whole goal in your statistics. Before, it read 43%.'],
      ['improved', 'Insights without food', 'Your score now comes from your training days and your habit goals. Tips, comparisons and reviews follow the same two.'],
      ['improved', 'Fuel has left', 'The food and calorie section is gone. What you logged there stays saved with your data.'],
      ['improved', 'Water is a normal habit', 'If you tracked water, its history came along, now in glasses. Want a reminder? Open the habit and set a time.'],
    ],
  },
  {
    v: '1.45.0', date: '2026-12-22',
    title: 'Habit deck',
    intro: 'A new widget for your home screen, in the newest Galeo app.',
    items: [
      ['new', 'One habit per card', 'Each habit gets its own card, with its color and heat map. Swipe down on the widget for the next one, up to go back.'],
      ['new', 'Check off from the card', 'Tap the round button to mark the habit done. Tap the card to open it in Galeo.'],
      ['improved', 'Same look as your widgets', 'The deck follows what you chose in Customize: tone, days and what it shows.'],
    ],
  },
  {
    v: '1.44.1', date: '2026-12-21',
    title: 'A theme that grows with you',
    intro: 'Your helmet now decides how Galeo looks.',
    items: [
      ['improved', 'Your theme follows your helmet', 'The colors and the particles are always those of the helmet you have now. Earn the next one and Galeo changes with you.'],
      ['improved', 'One choice in Appearance', 'Use your helmet\'s theme, a palette or your own colors. Past themes don\'t come back and the next ones are a surprise.'],
    ],
  },
  {
    v: '1.44.0', date: '2026-12-21',
    title: 'Every helmet has its world',
    intro: 'Every helmet now has a theme of its own.',
    items: [
      ['new', 'A theme for every helmet', 'Each helmet has its own colors, its own particles and a small mark: petals for the Samurai, green leaves for the Scout cap, embers for the Dragon. Settings → Appearance.'],
      ['new', 'Free, and earned by training', 'Helmet themes are on every plan.'],
      ['new', 'See it when you earn it', 'A new helmet shows its world on the level-up screen.'],
    ],
  },
  {
    v: '1.42.0', date: '2026-12-19',
    title: 'Caleb, for beginners',
    intro: 'Caleb now answers the first questions people ask.',
    items: [
      ['improved', 'Short on time', 'Tell Caleb "I only have 15 minutes" and he picks the first exercises of today\'s workout that fit, with the warm-up counted.'],
      ['improved', 'No equipment', 'No bar or training at home? Caleb shows where to say so and gives moves you can do anywhere.'],
      ['new', 'Words explained', 'Ask what RIR, RPE, a set, a superset, a deload or a negative means, in English or Spanish.'],
    ],
  },
  {
    v: '1.41.0', date: '2026-12-19',
    title: 'A warmer welcome',
    intro: 'New here? Galeo now starts with your first helmet.',
    items: [
      ['improved', 'Your straw hat, from the first screen', 'The welcome shows the straw hat you start with, moving. One screen shows the road from straw hat to crown.'],
      ['improved', 'A shorter start', 'The story of your answers appears at once, and how you found Galeo is the last question.'],
    ],
  },
  {
    v: '1.40.0', date: '2026-12-19',
    title: 'Clearer at a glance',
    intro: 'Insights says the one thing that matters, and locked screens show what you would get.',
    items: [
      ['improved', 'Insights: one decision first', 'Your score, one sentence and the one change worth making. Training, habits, food and body open with a tap. Small dips stay grey instead of red.'],
      ['improved', 'See before you unlock', 'Fuel and Insights show an example of the real screen under the unlock button, instead of an empty page.'],
      ['fixed', 'No protein advice when you hit it', 'Insights no longer tells you to hit your protein when your average already meets the target.'],
    ],
  },
  {
    v: '1.39.0', date: '2026-12-19',
    title: 'Numbers with a face',
    intro: 'Your big numbers now have their own shape.',
    items: [
      ['improved', 'A font for your numbers', 'Your score, your win, your streak and every big number use Outfit, a round, calm face made for numbers. The rest of the text stays as it was.'],
    ],
  },
  {
    v: '1.38.0', date: '2026-12-19',
    title: 'Calmer and easier to tap',
    intro: 'Small changes you will feel every day.',
    items: [
      ['improved', 'One tick, one signal', 'Checking a habit shows the XP rising from your finger, nothing more. Banners and the helmet\'s hop are for workouts, badges, perfect days and levels.'],
      ['improved', 'Rewards where the badge points', 'When Me shows a red dot, the reward waiting is the first thing on Me, on the right tab.'],
      ['improved', 'Easier to tap', 'Small buttons keep their look but catch your finger from further away. Screen readers hear which tab is open and start a sheet at its title.'],
    ],
  },
  {
    v: '1.37.4', date: '2026-12-19',
    title: 'Fair XP for workouts',
    intro: 'XP rewards training, not tapping Finish.',
    items: [
      ['improved', 'One workout a day earns full XP', 'The second workout of the day earns half, and more after that are logged without XP. Rest is part of getting stronger.'],
      ['improved', 'Tick sets as you go', 'Sets ticked all at once earn the base XP only. Ticking each set as you finish it also teaches Galeo your real rests.'],
      ['fixed', 'Records you can trust', 'A number far above your best asks once before it is saved, and never earns the record bonus.'],
    ],
  },
  {
    v: '1.37.3', date: '2026-12-19',
    title: 'XP that follows the real date',
    intro: 'Changing your phone\'s date no longer earns XP.',
    items: [
      ['fixed', 'A date set back pauses XP', 'If your phone\'s date is earlier than the last time Galeo was open, XP waits until that day comes. Today tells you, and lets you fix a wrong date.'],
      ['improved', 'Milestones you really lived', 'Days-free milestones, like 90 days without sugar, now also need you to have opened Galeo on about one day in four. Moving the date forward can\'t hand them out at once.'],
    ],
  },
  {
    v: '1.37.2', date: '2026-12-19',
    title: 'Fair XP for habits',
    intro: 'XP now rewards real habits, not how many you can create.',
    items: [
      ['improved', 'Up to 10 habits a day give XP', 'Every habit still counts for your streak and history. XP comes from the first 10 you finish each day.'],
      ['fixed', 'New habit XP once a day', 'Creating a habit gives 15 XP once a day, so deleting and creating habits again no longer adds up.'],
    ],
  },
  {
    v: '1.37.1', date: '2026-12-19',
    title: 'Safer plans',
    intro: 'Behind the scenes: paid plans are now checked with Google Play, not with your save file.',
    items: [
      ['improved', 'Checked by Google Play', 'Once plans are on sale, the app asks Google Play which plan you have every time it opens. A backup or a synced copy can no longer switch a plan on or off.'],
      ['fixed', 'Founders stay Founders', 'If you were here before plans existed, Pro is still yours for life. Nothing changes for you today.'],
    ],
  },
  {
    v: '1.37.0', date: '2026-12-19',
    title: 'Train in four tabs',
    intro: 'Train is shorter and every tab answers one question: what now, am I improving, which skill, how is it done.',
    items: [
      ['improved', 'Everything fits', 'Workouts, Progress, Skills and Library fit on the screen. The big card with your next workout stays on Workouts.'],
      ['new', 'Progress in one place', 'This week, readiness, your ladders and your records, together. Nothing was removed: Coach and Records moved here.'],
      ['improved', 'A shorter Workouts', 'Other workouts are folded, and Recent shows your last three sessions. "See all" opens the rest.'],
    ],
  },
  {
    v: '1.36.0', date: '2026-12-19',
    title: 'The set you\'re on, front and center',
    intro: 'Logging a workout is now about one thing: the set you\'re doing.',
    items: [
      ['improved', 'One big set', 'The set you\'re on has large − and + buttons and one white "Done" that starts your rest. Easier to hit with tired, sweaty hands.'],
      ['improved', 'Quiet rows for the rest', 'Finished and upcoming sets take one line each. Made a mistake? Tap the ✓ to reopen a set.'],
      ['improved', 'Tips when you want them', 'Grip, width and form tips are folded under each exercise.'],
      ['improved', 'Finish when you\'re done', '"Finish" turns white once every set is done.'],
    ],
  },
  {
    v: '1.35.1', date: '2026-12-19',
    title: 'A cleaner Galeo',
    intro: 'Small things that were out of place are back where they belong, and Me now starts with you.',
    items: [
      ['improved', 'You first on Me', 'Your Main Quest and missions open the screen. Your plan and your account moved to the end.'],
      ['improved', 'Done habits stay readable', 'A finished habit is dimmed with its green check, no longer crossed out.'],
      ['fixed', 'Sharper charts', 'The numbers of the weight chart are no longer squashed, and the goal line of Workouts per week stays inside its chart.'],
      ['fixed', 'Small fixes', '"+10 XP" stays on one line, "Main Quest" no longer covers its skill, and the sign-in page looks like Galeo.'],
    ],
  },
  {
    v: '1.35.0', date: '2026-12-19',
    title: 'Quieter reminders',
    intro: 'Reminders were too many and always the same. Now Galeo writes less, and only when it has something to say.',
    items: [
      ['fixed', 'One reminder, not all of them', 'Giving a habit a time used to switch on water, workout and verse reminders too. Now it only turns on habit reminders.'],
      ['improved', 'Water twice a day, at most', 'Water checks come at midday and in the afternoon, only if you\'re behind, and start from what you\'ve already had. No water logged in a week? They pause by themselves until your next glass.'],
      ['improved', 'Reminders that fit the habit', 'Your streak, your own reason, how much is done, or a line for the time of day. Habits at about the same time arrive together.'],
      ['improved', 'Three a day, at most', 'Galeo sends at most three reminders a day on its own. The habit times you set always ring.'],
      ['fixed', 'No more pile-up', 'Opening Galeo clears the reminders it already showed you.'],
    ],
  },
  {
    v: '1.34.0', date: '2026-12-17',
    title: 'Galeo learns how you train',
    intro: 'The part that decides your next workout is new. It reads the whole session, not set by set. Your history stays as it was, and it already learns from it.',
    items: [
      ['new', 'Today\'s workout, ready to read', 'Open Train and see every exercise, the reps for each set, the weight, the rest and the reason, before you start.'],
      ['improved', 'Targets that make sense', 'Did 15, 2 and 5? You no longer get 16, 3 and 6. Galeo spreads the same reps evenly and gives you more rest.'],
      ['improved', 'More only when you are ready', 'If you miss a target, go to the limit, get weaker or come back from a break, the next workout adapts. Gym and calisthenics each follow their own rules.'],
      ['new', 'Rest that learns from you', 'Galeo measures how long you really rest. If you usually need 3 minutes, that becomes your timer.'],
      ['new', 'Something hurts?', 'Train → the gear button: choose shoulders, elbows, knees or back, and those moves stay out. Without a bar, the workout changes too.'],
      ['new', 'Goals with a date', 'Choose 90 days, 6 or 12 months. Galeo suggests a target you can reach and shows the next step.'],
    ],
  },
  {
    v: '1.33.0', date: '2026-12-16',
    title: 'Start from Today',
    intro: 'Today now knows which workout is yours, and the first helmet is earned by training.',
    items: [
      ['new', 'Your workout, one tap away', 'Today shows the name of your workout and how it starts. Press Start and you are in. On rest days it tells you what comes next.'],
      ['improved', 'After a workout, back to your helmet', 'The last screen says when your next workout is, and closing it takes you to Today.'],
      ['improved', 'Everyone starts in the straw hat', 'New people begin at level 1. The first workout earns the next helmet.'],
      ['fixed', 'Progressions you can read', 'In Spanish the words were squeezed into a thin column. Now they have room, and the button says what it does.'],
    ],
  },
  {
    v: '1.32.0', date: '2026-12-16',
    title: 'Make the widgets yours',
    intro: 'The habit widgets now have a Customize tab, on a rounder glass. You need the newest Galeo app on Android.',
    items: [
      ['new', 'Customize your habit widgets', 'Color, black or light glass, how much you see through it, squares or circles, and what it shows. Me → Settings → Widgets → Customize.'],
      ['new', 'See it before you leave', 'The preview is your real widget, with your habits, on the colors of your wallpaper.'],
      ['new', 'Days that shine with your streak', 'Each day in a row is a little brighter. On the fifth it reaches full color.'],
      ['improved', 'Rounder glass', 'Every glass widget has softer corners, and light that runs along its edge.'],
      ['fixed', 'Graphite is gray again', 'With the Graphite palette the widgets looked purple. Now they are black and gray.'],
    ],
  },
  {
    v: '1.31.0', date: '2026-12-15',
    title: 'Galeo on your home screen',
    intro: 'Four glass widgets for Android, part of Basic. You need the newest Galeo app to add them.',
    items: [
      ['new', 'Check habits without opening the app', 'The Habits widget shows today\'s list with the last days of each one. Tap the circle and it counts, streak and XP included.'],
      ['new', 'A heat map for one habit', 'Choose a habit and its map lives on your home screen. Add one for each habit if you like.'],
      ['new', 'Train and Helmet', 'Your next workout with your week, and your helmet with the way to the next level.'],
      ['new', 'In your colors', 'Each habit keeps the color you chose: the song that is playing, your theme or its own. The song works with Galeo closed too.'],
      ['improved', 'How to add them', 'Me → Settings → Widgets, or hold an empty spot on your home screen and look for Galeo.'],
    ],
  },
  {
    v: '1.30.0', date: '2026-12-15',
    title: 'Meet Galeo',
    intro: 'Same app, new name. Everything you logged is still here.',
    items: [
      ['new', 'A name from the helmet', 'In Latin, galeo means "I put a helmet on". That is what you do here, one level at a time.'],
      ['new', 'A straw hat as the logo', 'It is how everyone starts: with the humblest thing you can wear on your head, and a long road to the diamond helmet.'],
      ['improved', 'New icon on Android', 'Your home screen shows the new name and icon once you install the newest Android app over this one. Your progress stays.'],
    ],
  },
  {
    v: '1.29.1', date: '2026-12-15',
    title: 'A cleaner top on Today',
    intro: 'The greeting is gone. Today now opens with the date and Galeo.',
    items: [
      ['improved', 'No more greeting', 'Just the date, the logo and the name, so your helmet and your habits sit higher on the screen.'],
    ],
  },
  {
    v: '1.29.0', date: '2026-12-15',
    title: 'Habits in your colors',
    intro: 'Each habit can follow your music, stay on your theme or have a color of its own.',
    items: [
      ['new', 'Choose who decides the color', 'Edit a habit → Color: Song changes with what is playing, Theme stays the same, My color is yours to pick.'],
      ['new', 'Sixteen colors', 'From red to silver. They look the same in every palette.'],
      ['improved', 'Icons wear the color', 'The icon of every habit now shows its color on Today and on Habits.'],
      ['improved', 'Your progress listens too', 'While a song plays, the bar under your helmet takes a soft tone of its cover. Music colors are in Pro.'],
    ],
  },
  {
    v: '1.28.0', date: '2026-12-15',
    title: 'A quieter Today',
    intro: 'Today is now your helmet, your habits and your week. Everything else moved to where it belongs.',
    items: [
      ['improved', 'Your helmet, with nothing around it', 'It stands free on the screen, with your level and your XP right under it.'],
      ['improved', 'Habits right below', 'Check off your day without scrolling past other cards. Start your workout from its habit or from Train.'],
      ['improved', 'Reviews step aside', 'Once you open a review it leaves Today. You can always read it again in Insights.'],
      ['improved', 'Main Quest and missions are on Me', 'Same quest, same missions, same XP. With Faith mode, the verse of the day is on Habits.'],
    ],
  },
  {
    v: '1.27.0', date: '2026-12-14',
    title: 'Thirty helmets to earn',
    intro: 'The shields are gone. Your level is now a 3D helmet that moves, from a straw hat to a diamond helmet that flies.',
    items: [
      ['new', 'Your helmet on Today', 'Tap it and it spins, drag it to turn it. Your level and the way to the next one are right under it. Your XP and levels stay as they were.'],
      ['new', 'A real Path to King', 'A road you climb from the bottom. Thirty helmets, each in its own place: a castle, a volcano, a Viking ship, the moon. Tap any of them to see it move, also the ones you still have to earn.'],
      ['new', 'A fire for your streak', 'It starts small and yellow, and grows and changes color every day you show up. After a year it has every color. Tap it to see what comes next.'],
      ['new', 'Three new palettes', 'Aurora, Glacier and Dune. The round button at the top of Today opens every palette and the colors from your music.'],
      ['new', 'One color, a whole palette', 'Slide to a color you like and Galeo builds a palette around it that stays easy to read. In Pro.'],
      ['improved', 'Colors from any music app', 'Spotify, YouTube Music, Apple Music, Deezer: in the Android app Galeo takes the colors of whatever is playing.'],
      ['improved', 'Light on every phone', 'Only the helmet you are looking at moves, and it adapts to your phone by itself. Settings → Training & app → Helmet makes it a still picture.'],
    ],
  },
  {
    v: '1.24.0', date: '2026-12-14',
    title: 'Glass where you touch',
    intro: 'The menu, the workout bar and some buttons are now panes of dark glass: what is behind them shows through, softly blurred.',
    items: [
      ['new', 'A glass menu', 'The color of your screen comes through it, and a light in your palette marks where you are.'],
      ['new', 'A glass workout bar', 'It glows green while you train and changes color while you rest.'],
      ['improved', 'Easy to read, also on slower phones', 'The glass darkens what is behind your text. On slower phones Galeo keeps the look without the blur.'],
    ],
  },
  {
    v: '1.23.0', date: '2026-12-14',
    title: 'See every habit',
    intro: 'Each habit now opens with a map of your year, its trend and the days you do it best, with the numbers explained in one sentence.',
    items: [
      ['new', 'A map of your year', 'One square per day: the stronger the color, the more you did. Tap any day, or switch to Month.'],
      ['new', 'Trend and weekly rhythm', 'Touch the line to read any week or month, and see which day is your best and which is the hardest. In Basic.'],
      ['new', 'Habit by habit, at a glance', 'The Habits screen shows the last five weeks of each habit side by side. Tap one to open it.'],
      ['improved', 'Jump between habits', 'The icons at the top of a habit take you to the next one without closing it.'],
    ],
  },
  {
    v: '1.22.0', date: '2026-12-14',
    title: 'One number, one next step',
    intro: 'Galeo is calmer: mostly black and white, with color only where it tells you something. Each screen starts with the number that matters and what it means.',
    items: [
      ['new', 'Today starts with today', 'Your day in one number, what it means, and your workout with its Start button right below.'],
      ['improved', 'A quieter look', 'Flat cards, white buttons and one accent. Your palette is still yours: it colors your rings, tabs and links.'],
      ['improved', 'Coach Caleb never in the way', 'The Coach button now sits next to the menu, so it no longer covers your habits.'],
      ['improved', 'Reminders with your numbers', 'They tell you what you did last time and what to aim for today. Galeo offers to turn them on after a workout.'],
      ['fixed', 'The right next workout', 'If you swap the day Galeo suggests, the one you skipped comes next instead of repeating the one you just did.'],
      ['fixed', 'Small things', 'Coach Caleb no longer suggests a question he can\'t answer, and the calorie mission counts calories, not liters.'],
    ],
  },
  {
    v: '1.21.0', date: '2026-12-13',
    title: 'A calmer start',
    intro: 'Opening Galeo now feels like one smooth movement: the logo for a moment, and then your day.',
    items: [
      ['new', 'A new opening', 'The logo appears, a soft light crosses it and your screen takes its place, all in about a second.'],
      ['improved', 'Today is there sooner', 'When you come back during the day, Galeo shows your Today screen right away while the rest finishes loading.'],
      ['improved', 'Your colors from the start', 'The background opens in your own palette instead of changing color halfway.'],
      ['fixed', 'Nothing appears out of place', 'The Coach button and an empty menu no longer show up before your screen.'],
    ],
  },
  {
    v: '1.20.0', date: '2026-12-11',
    title: 'See what each plan does',
    intro: 'The plans screen now has a full comparison: every Basic and Pro feature on a small live screen you can touch, with example data.',
    items: [
      ['new', 'Full comparison', 'Me → See plans → View full comparison. Swipe through the features, tap inside the screens and finish with everything side by side.'],
      ['improved', 'Five habits on Free', 'Free now holds 5 habits instead of 4. Basic and Pro still have no limit.'],
      ['improved', 'Colors, sorted', 'The ready-made palettes are in Basic. Your own colors, the background glow, the glass blur and the colors from your music are in Pro.'],
      ['fixed', 'Skill trees', 'The steps you haven\'t reached line up again, and the buttons of your current step fit on small phones.'],
    ],
  },
  {
    v: '1.19.0', date: '2026-12-11',
    title: 'Clearer plans',
    intro: 'Each plan now has one job: Free trains you, Basic is your daily system and Pro shows you what works. Every feature says which plan it belongs to before you tap it.',
    items: [
      ['new', 'Habit analytics', 'Habits has a new card with your last 30 days, habit by habit. It comes with Basic.'],
      ['improved', 'A label on every feature', 'Palettes, tabs and locked features show Basic or Pro next to their name. Me → See plans lists what each plan includes, Free too.'],
      ['improved', 'What\'s in Free', 'Workouts, training history, the exercise library, up to 5 habits, XP and ranks, and Coach Caleb\'s chat.'],
      ['improved', 'What\'s in Basic', 'Nutrition, daily missions, unlimited habits, skills, progressions, custom routines and every palette.'],
      ['improved', 'What\'s in Pro', 'Training analytics for your day, week, month and year, the Coach, Weekly coach, Records, your own colors and music colors.'],
      ['improved', 'Nothing you logged is lost', 'If something you used is now in another plan, its data stays saved and comes back with the plan.'],
      ['improved', 'Change your Main Quest', 'Today → Main Quest → Change quest.'],
      ['improved', 'The Focus and Quiet palettes', 'They are gone. If you used one, you are back on Midnight.'],
      ['fixed', 'Your plan stays with you', 'Choosing which progress to keep after signing in, or importing a backup, no longer loses your plan.'],
    ],
  },
  {
    v: '1.18.1', date: '2026-12-09',
    title: 'Safer and sturdier',
    intro: 'A round of work under the hood so your progress and your account stay safe.',
    items: [
      ['fixed', 'Safer sign-in on Android', 'Galeo now only accepts a Google sign-in that it started itself.'],
      ['improved', 'No frozen screens', 'If a screen ever hits a problem, it tells you and offers Try again, and the other tabs keep working.'],
      ['improved', 'Your progress is protected', 'If saved progress can\'t be opened, Galeo keeps a copy instead of starting over. Me → Settings → Your data can download it.'],
      ['fixed', 'Song names', 'Songs and videos with unusual characters in their names now show correctly in Appearance.'],
    ],
  },
  {
    v: '1.18.0', date: '2026-12-09',
    title: 'Exercise figures in 3D',
    intro: 'The exercise figures now have light, shadow and depth.',
    items: [
      ['improved', 'Exercise figures in 3D', 'The figures now have light and shadow, joints, a far side set back and a shadow on the floor. The guide moves like a real rep: a steady lift, a short squeeze, a slow way down.'],
    ],
  },
  {
    v: '1.17.0', date: '2026-12-01',
    title: 'A new welcome',
    intro: 'People who install Galeo now get to know it one question at a time, and Galeo gets to know them: how they train, how last week went and what gets in their way.',
    items: [
      ['new', 'Slide to begin', 'A glass bar that turns from red to green as you slide.'],
      ['new', 'Your answers, read back', 'Galeo types out what it heard, then shows how progressive overload works and builds a plan around it.'],
      ['improved', 'A plan that fits', 'Training days start from how much you really trained last week, and the plan names what it does for the things you said get in your way.'],
    ],
  },
  {
    v: '1.16.0', date: '2026-11-29',
    title: 'Your weekly review',
    intro: 'Galeo now reviews your training, habits, nutrition and water every week, month, quarter and year, compares them with the period before and tells you what to focus on next.',
    items: [
      ['new', 'Weekly review', 'On your review day (Monday unless you change it) a full-screen review opens once: your score, wins, interactive charts and three moves for next week. It also waits on Today for a few days.'],
      ['new', 'Insights', 'Today → This week → Insights: day, week, month and year views with tap-able bars, comparisons with the period before and tips that quote your own numbers.'],
      ['new', 'Ask Caleb', '“How was my week?” or “¿Cómo me fue este mes?” gets a short summary and a button to the full review.'],
      ['new', 'Export for AI', 'Me → Settings → Reviews & insights saves every review as plain numbers you can hand to an AI or a spreadsheet.'],
      ['fixed', 'Caleb in Spanish', '“Tengo sed” and questions about “fe” now get the right answer.'],
    ],
  },
  {
    v: '1.15.2', date: '2026-11-26',
    title: 'Put the workout bar where you want it',
    intro: 'Hold the floating workout bar and drag it anywhere, or let go for a menu to shrink it or send it to the top, middle or bottom.',
    items: [
      ['new', 'Your workout color', 'While you train the bar takes the Live workout color (Me → Settings → Appearance). With music colors on, it follows the album.'],
      ['new', 'Shrink it', 'A small pill with the ring and the time. Tap it to bring the full bar back.'],
    ],
  },
  {
    v: '1.15.1', date: '2026-11-26',
    title: 'One glass bar for your workout',
    intro: 'The timer, the exercise you\'re on and the rest countdown now live in one bar that stays at the top while you scroll. Tap it for rest controls and Set done.',
    items: [
      ['new', 'Your rest color', 'The bar turns green while you train and takes the Rest timer color while you rest (Me → Settings → Appearance). With music colors on, it follows the album.'],
      ['fixed', 'Habits fit the screen', 'Long habit descriptions no longer push the habit list wider than the phone.'],
    ],
  },
  {
    v: '1.15.0', date: '2026-11-26',
    title: 'Galeo in Spanish',
    intro: 'The whole app now speaks Spanish: screens, Coach Caleb, reminders and the exercise library.',
    items: [
      ['new', 'Choose your language', 'Me → Settings → Language: Automatic (follows your phone), English or Español. You can also pick it on the welcome screen.'],
      ['new', 'Caleb understands Spanish', 'Ask “¿qué entreno hoy?”, or tell him “peso 62 kg” or “tomé 2 vasos” and he logs it.'],
      ['improved', 'Privacy policy link', 'Me → Settings → Your data now links to the privacy policy.'],
    ],
  },
  {
    v: '1.14.1', date: '2026-11-24',
    title: 'A cleaner Me',
    intro: 'Me now shows just your progress. Everything else has its own Settings screen.',
    items: [
      ['new', 'Settings', 'Tap the gear on Me: notifications, appearance and music colors, training and app settings, badges and your data, each on its own page.'],
      ['improved', 'Snappier motion', 'The stretch at the top and bottom springs back about twice as fast, and the title bar appears instantly.'],
      ['fixed', 'Effects switching off', 'On some phones the stretch and touch effects turned themselves off a few seconds after opening the app. They now stay on.'],
    ],
  },
  {
    v: '1.14.0', date: '2026-11-24',
    title: 'Fluid motion',
    intro: 'Galeo now moves like your phone\'s own apps: soft, springy and fast.',
    items: [
      ['new', 'Elastic edges', 'Pull past the top or bottom of a screen and it stretches, then springs back. A fast scroll bounces softly at the end.'],
      ['new', 'Compact title', 'When the big title scrolls away, a slim bar with the screen\'s name stays at the top.'],
      ['new', 'Touch highlight', 'Cards light up softly under your finger.'],
      ['improved', 'Full refresh rate', 'The Android app now asks for your screen\'s fastest refresh rate (90, 120 or 144 Hz). Install the new app version once to get it.'],
      ['improved', 'Faster Me screen', 'Changes on the Me screen redraw faster.'],
    ],
  },
  {
    v: '1.13.1', date: '2026-11-24',
    title: 'A new name',
    intro: 'Thanks for training with us. We hope you\'re enjoying the app! This is our biggest update yet: a new name, a smoother feel and new ways to go further.',
    items: [
      ['new', 'A new name and look', 'The app has a new name, and a new logo on your home screen.'],
      ['new', 'Plans', 'Free keeps everything you need to train. Basic and Pro add skill trees, unlimited habits, Coach analysis, Records and custom routines. Lifetime is Pro with one payment.'],
      ['new', 'Faith mode', 'Verse of the day, Scripture in workouts and prayer habits now live behind one switch in Me → Settings.'],
      ['new', 'Graphics setting', 'Me → Settings → Graphics. Auto switches slower phones to Smooth so scrolling stays fluid.'],
      ['improved', 'Much smoother', 'Taps respond up to 5× faster, screens crossfade and a pill slides between tabs. Built for 120 Hz screens.'],
      ['improved', 'Your account, your choice', 'Delete your account and cloud backup any time from Me → Account.'],
      ['improved', 'Reminders', 'Exact reminder times are now optional (Me → Notifications → Exact times).'],
      ['fixed', 'Updates arrive right away', 'Galeo now refreshes itself a few seconds after an update is ready, instead of waiting for a full restart.'],
      ['fixed', 'Smoother sheets', 'Pop-up sheets no longer blur the whole screen, which caused stutter on some Android phones.'],
      ['fixed', 'Music colors', 'Could fail when the app went to the background while it was still starting.'],
      ['fixed', 'Badges', 'Three gym badges were listed twice.'],
    ],
  },
];
const RELEASE_KINDS = { new: ['New', 'star'], improved: ['Improved', 'up'], fixed: ['Fixed', 'check'] };
const LAST_VERSION_BEFORE_NOTES = '1.10.0';   // what people had before "What's new" existed

/* 1.10.0 < 1.13.0 */
function cmpVersion(a, b) {
  const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return d; }
  return 0;
}

const WhatsNew = {
  unseen() {
    const seen = S.seenVersion || LAST_VERSION_BEFORE_NOTES;
    return RELEASES.filter(r => cmpVersion(r.v, seen) > 0 && cmpVersion(r.v, VERSION) <= 0);
  },
  markSeen() { if (S.seenVersion !== VERSION) { S.seenVersion = VERSION; save(); } },
  /* On start-up: show once, after the first screen has painted, never over onboarding or a workout */
  maybeShow() {
    if (!S.onboarded || S.active) return;
    const list = this.unseen();
    if (!list.length) return this.markSeen();
    setTimeout(() => { if (!document.querySelector('.sheet-wrap')) this.open(list); }, 900);
  },
  open(list = RELEASES.slice(0, 1)) {
    openSheet(whatsNewHTML(list.slice(0, 3)), { cls: 'tall whatsnew', onClose: () => this.markSeen() });
    SFX.play('levelUp');
  },
};

function whatsNewHTML(list) {
  const top = list[0], name = S.profile.name ? `, ${esc(S.profile.name)}` : '';
  const item = ([kind, title, text]) => `<li class="wn-item"><span class="wn-ic ${kind}">${icon(RELEASE_KINDS[kind][1], 'sm')}</span>
    <div><b>${esc(title)}</b><p class="small muted">${esc(text)}</p></div></li>`;
  const release = (r, i) => `<section class="wn-release">
      ${i ? `<h4 class="wn-older">Also in v${esc(r.v)} · ${esc(r.title)}</h4>` : ''}
      ${Object.keys(RELEASE_KINDS).map(k => {
        const its = r.items.filter(x => x[0] === k);
        return its.length ? `<div class="wn-group"><span class="wn-kind ${k}">${RELEASE_KINDS[k][0]}</span><ul class="wn-list">${its.map(item).join('')}</ul></div>` : '';
      }).join('')}
    </section>`;
  return `<div class="wn-head">
      <div class="wn-logo">${logoSVG({ size: 72 })}</div>
      <p class="eyebrow gold mt">What's new · v${esc(top.v)}</p>
      <h2>${esc(top.title)}</h2>
      <p class="small muted wn-intro">Hey${name}! ${esc(top.intro)}</p>
    </div>
    ${Plan.founder() && list.some(r => ['1.13.1', '1.19.0', '1.20.0'].includes(r.v)) ? `<div class="plan-founder mt">${icon('crown', 'sm')} <span>You were here first, so you're a <b>Founder</b>: every Pro feature is yours for life, on us.</span></div>` : ''}
    ${list.map(release).join('')}
    <button class="btn primary wide mt" data-act="closeSheet">Let's go</button>
    <p class="tiny muted center-t mt-s">See this again any time: Me → the version number.</p>`;
}

const WHATSNEW_ACT = { whatsNew: () => WhatsNew.open() };
