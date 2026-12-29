/** Texts of the sealed pages. Same voice as i18n/dict.ts; kept apart because only these pages load them. */
const text = {
  'banner.local': 'Local fork of BSC testnet. Test funds only. The Flap contracts are the deployed ones; the encryption is a stand-in, so amounts are not really secret here.',
  'banner.testnet': 'BSC testnet. Test money only. The contracts are unaudited and not on mainnet.',
  'footer.body': 'The sealed launch contracts have had no audit and run on BSC testnet only. The test money has no value, and no page here should ever ask you for real BNB.',
  'nav.launches': 'Launches', 'nav.try': 'Find the whale', 'nav.proof': 'Proof',
  'banner.try': 'This page is a simulation. The wallets and amounts are made up in your browser and nothing is sent.',

  'wh.title': 'Find the whale', 'wh.lead': 'Five wallets join a token launch. One of them puts in far more than the others. Can you tell which?',
  'wh.sim': 'Simulation, no wallet needed', 'wh.simBody': 'These five wallets are made up. The other pages use the real contracts.',
  'wh.switch': 'Kind of launch', 'wh.public': 'Public launch', 'wh.sealed': 'Sealed launch',
  'wh.hPublic': 'What everyone sees', 'wh.hSealed': 'What everyone sees', 'wh.total': 'total {v} USD', 'wh.totalShut': 'total sealed',
  'wh.whale': 'Whale', 'wh.yours': 'Your pick', 'wh.level': 'one price', 'wh.cap': 'envelope 1,000 USD', 'wh.pick': 'Pick wallet {w}', 'wh.saw': 'Wallet {w} put in {v} USD', 'wh.sawShut': 'Wallet {w} put in one envelope. The amount inside is sealed.',
  'wh.public.h': 'One look is enough', 'wh.public.b': 'Every deposit is public. A bot copies the biggest wallet, or waits until the last second and jumps in when it knows the pool.', 'wh.public.go': 'Seal the deposits',
  'wh.sealed.h': 'Now find the whale', 'wh.sealed.b': 'New launch, new amounts. Everyone hands over the same 1,000 USD envelope, and only its owner knows how much of it counts. Pick a wallet.',
  'wh.guessed.h': 'Was it {w}?', 'wh.guessed.b': 'The window is over. The total is opened, {v} USD, and the token launches at one price. Who put in what stays sealed. In a real launch this is where it ends: nobody can tell you if {w} was the whale.', 'wh.guessed.go': 'Open the envelopes', 'wh.onlyHere': 'Possible only here, because these wallets are made up.',
  'wh.shown.h': 'The envelopes', 'wh.right': 'You picked {w}, and {w} was the whale with {v} USD. That was luck, one chance in five.', 'wh.wrong': 'The whale was {w} with {v} USD. Nothing on the page could have told you.', 'wh.again': 'Deal again',

  'wc.title': 'What it changes',
  'wc.1': 'While it is open', 'wc.1p': 'Everyone watches the pool grow, deposit by deposit.', 'wc.1s': 'Everyone sees the number of envelopes and a wide range for the total.',
  'wc.2': 'The biggest wallet', 'wc.2p': 'Visible at once, so it gets copied.', 'wc.2s': 'Not shown, and not shown later either.',
  'wc.3': 'The best moment for a bot', 'wc.3p': 'The last seconds, when it knows the pool.', 'wc.3s': 'None. It commits blind, like everyone else.',
  'wc.4': 'If the minimum is missed', 'wc.4p': 'Everyone sees by how much, and each refund shows an amount.', 'wc.4s': 'A zero is opened. Every wallet gets the same envelope back.',
  'wc.5': 'After the launch', 'wc.5p': 'Every share is public for good.', 'wc.5s': 'The total and the one price are public. Shares are not, until someone takes tokens out.',

  'wn.title': 'Now with the real contracts', 'wn.body': 'You do not need a wallet for that either. The launch page can make a test wallet in your browser and give it free test money.', 'wn.join': 'Join a sealed launch', 'wn.proof': 'See the testnet launches',

  'pf.title': 'Proof', 'pf.lead': 'Every sealed launch on BSC testnet, read from the chain when you open this page. Nothing here comes from the local fork or a simulation.',
  'pf.local': 'You are on the local fork', 'pf.localBody': 'This page lists BSC testnet only.', 'pf.toTestnet': 'Switch to BSC testnet',
  'pf.none': 'No testnet launch yet', 'pf.noneBody': 'The contracts are not on BSC testnet yet. Launches appear here by themselves once they are.', 'pf.empty': 'The contracts are on BSC testnet, but nobody has made a launch yet.',
  'pf.ours': 'Who is behind these wallets', 'pf.oursBody': 'Launches with a list of transactions were run by us, with our own test wallets. They show that the contracts work, not that people use them.',
  'pf.contracts': 'Contracts', 'pf.earlier': 'Earlier contracts, replaced', 'pf.madeEarlier': 'the earlier one, since replaced',
  'pf.earlierBody': 'We replaced this factory on 26 December 2026. Its encrypted money token had a flaw: once its supply was full, at about 18 trillion test USD, a further deposit would have been taken and nothing credited. Test USD is free to mint, so anyone could have filled it. No launch here was affected. They stay listed, and money in them can still be taken out.',
  'pf.source': 'verified source', 'pf.factory': 'Factory', 'pf.impl': 'Launch contract every launch copies', 'pf.launch': 'Launch', 'pf.window': 'Window closes', 'pf.opened': 'Opened by Zama', 'pf.zero': '0, the minimum was missed', 'pf.token': 'Token', 'pf.pool': 'Pool', 'pf.txs': 'All {n} transactions', 'pf.checkHint': 'Your browser can check Zama’s proof again.', 'pf.openHint': 'Still sealed.', 'pf.never': 'Never opened', 'pf.neverHint': 'Everyone could take the whole envelope back.', 'pf.open': 'Open',
  'pf.not': 'What this does not prove', 'pf.not1': 'The contracts are unaudited.', 'pf.not2': 'Test money has no value, so nobody had a reason to attack these launches.', 'pf.not3': 'Wallet addresses and timing are public.', 'pf.not4': 'The amount in a single envelope can only be checked by its owner, or by someone the owner lets read it.',

  'tw.start': 'Try it with a test wallet', 'tw.startHint': 'Made in this browser, nothing to install. For test money only.', 'tw.name': 'Test wallet', 'tw.warn': 'Its key is stored in this browser. Never send real money to it.',
  'tw.gasBody': 'Your test wallet has no test BNB for gas yet.', 'tw.gas': 'Get free gas', 'tw.address': 'Or send some test BNB yourself:', 's.gas': 'Sending test BNB to your wallet',
  'err.gas.off': 'Free gas is not switched on here. Send some test BNB to the address below.', 'err.gas.used': 'This wallet already got gas or was used before.', 'err.gas.empty': 'The free gas has run out. Send some test BNB to the address below.', 'err.gas.busy': 'The gas could not be sent. Try again in a moment.',

  'sh.title': 'Show my number to someone', 'sh.body': 'One address can then read how much you committed in this launch, until the date you set. It cannot move anything.', 'sh.who': 'Address that may read it', 'sh.long': 'For how long', 'sh.give': 'Let them read it', 'sh.public': 'Everyone can see that you gave access and to whom, but not the number.',
  'sh.active': '{who} can read your number until {d}.', 'sh.link': 'Send this link to anyone listed:', 'sh.looking': 'Looking up who can read it…', 'sh.unknown': 'Could not look up who can read your number, so this list may be incomplete.', 'sh.revoke': 'Take it back', 'sh.revokeHint': 'After that they cannot ask for the number again. What they already read, they know.',
  'sw.title': 'Shown to you', 'sw.connect': '{who} sent you this link to show you a number. Connect the wallet they gave access to.', 'sw.body': '{who} lets you read how much they committed.', 'sw.none': '{who} has not given {me} access, or it has ended.', 'sw.read': 'Read it',
  'net.local': 'Local fork', 'net.testnet': 'BSC testnet', 'net.money': 'test money only', 'net.brand': 'Sealed', 'net.gas': 'test BNB',
  'wallet.demo': 'Demo {n}', 'wallet.useDemo': 'Use demo wallet', 'wallet.treasury': 'treasury',
  'tools.title': 'Fork tools', 'tools.move': 'Move chain time forward', 'tools.moved': 'Chain time moved forward {d}.',

  'list.title': 'Sealed launches',
  'list.lead': 'Every wallet puts in the same envelope. How much of it you commit is encrypted in your browser: other depositors, the creator and we cannot read it. When the window closes only the total is opened, and everyone gets the same price.',
  'list.create': 'Create a sealed launch', 'list.empty': 'No sealed launches yet', 'list.emptyBody': 'Create the first one.',
  'list.none': 'Not deployed on this network yet', 'list.noneBody': 'You can create and join sealed launches here once the contracts are on this network.',
  'list.col.launch': 'Launch', 'list.col.state': 'Status', 'list.col.pool': 'Pool', 'list.col.wallets': 'Envelopes', 'list.col.time': 'Time',
  'list.sealedTotal': 'Total sealed', 'list.each': '{v} each', 'list.opened': '{v} in total', 'list.never': 'Total never opened',
  'list.opensIn': 'Opens in', 'list.closesIn': 'Closes in', 'list.closed': 'Closed', 'list.more': 'The latest {n} of {total} are listed.',
  'list.fig.launches': 'sealed launches', 'list.fig.envelopes': 'envelopes put in', 'list.fig.launched': 'launched on Flap',

  'how.1': 'Same envelope for everyone', 'how.1b': 'Each wallet puts in the same amount, so a deposit shows nothing about you.',
  'how.2': 'Your number is encrypted', 'how.2b': 'You choose how much of the envelope to commit. It leaves your browser encrypted, and you can change it until the window closes.',
  'how.3': 'Only the total is opened', 'how.3b': 'Zama’s key holders decrypt one number after the window. If the minimum was missed they decrypt a zero, and the total stays closed for good.',
  'how.4': 'One launch, one price', 'how.4b': 'One transaction creates the token and its pool on Flap. Tokens and change are paid out encrypted.',

  'st.upcoming': 'Not open yet', 'st.open': 'Open', 'st.ended': 'Ready to open', 'st.decrypting': 'Opening the total', 'st.launched': 'Launched', 'st.refunding': 'Refunds open',

  'l.back': 'Sealed launches', 'l.notFound': 'This is not a sealed launch', 'l.notFoundBody': 'The address was not created by our factory. Do not send it anything.',
  'l.opensIn': 'Opens in', 'l.closesIn': 'Closes in', 'l.closed': 'Window closed', 'l.window': 'Window {d}', 'l.tax': 'Tax {b}% / {s}%', 'l.sealed': 'Sealed launch',
  'l.pool': 'The pool', 'l.envelopes': '{n} envelopes', 'l.envelope1': '1 envelope', 'l.fTotal': 'Total', 'l.fWallets': 'Wallets', 'l.fEach': 'Each puts in', 'l.fPrice': 'Price for everyone', 'l.fPriceV': 'per 1 million {sym}', 'l.fPriceWait': 'Set when the total is opened', 'l.fPriceNone': 'No launch, no price',
  'l.hidden': 'Sealed', 'l.hiddenOf': 'The total is opened\nafter the window', 'l.inTotal': '{q} in total', 'l.fromWallets': 'from {n} wallets',
  'l.missedBig': 'Closed', 'l.missedOf': 'The total was\nnever opened', 'l.lateOf': 'The launch ran\nout of time',
  'note.open': 'Launches if the total is {min} or more and at least {n} wallets take part.', 'note.few': '{n} more wallets needed before this can launch.', 'note.few1': '1 more wallet needed before this can launch.',
  'note.ended': 'The window is over. Anyone can open the total and launch.', 'note.decrypting': 'Waiting for the decrypted total and its proof.',
  'note.launched': 'Everyone paid {price} {q} for 1 million {sym}.', 'note.refunding': 'No launch. Every wallet takes its whole envelope back.', 'note.over': '{pct}% of every commitment was used. The rest is change.',

  'g.you': 'You', 'g.somewhere': 'The total is somewhere in here', 'g.rangeV': '{lo} to {hi}', 'g.same': 'Same envelope, same price', 'g.wallets': '{n} wallets', 'g.more': '+{n} more', 'g.empty': 'No envelopes yet', 'g.emptyOpen': 'Put in the first envelope',
  'g.min': 'min', 'g.max': 'max', 'g.total': '{v} in total', 'g.used': '{v} into the launch', 'g.change': '{v} handed back', 'g.still': 'Who put in what stays sealed', 'g.back': 'Whole envelopes go back', 'g.level': 'One price for everyone', 'g.reached': 'minimum reached',
  'g.aria': '{n} wallets each put in an envelope of {e}. The total is between {lo} and {hi} and is still sealed. Minimum {min}, maximum {max}.',
  'g.ariaDone': 'Total {total} from {n} wallets. The amount of each wallet stays sealed.', 'g.ariaBack': '{n} envelopes of {e} go back to their owners.',

  't.created': 'Created', 't.open': 'Envelopes in', 't.total': 'Total opened', 't.launch': 'Launch', 't.refund': 'Refunds', 't.by': 'by {who}', 't.until': 'until {d}', 't.wait': 'Only the sum', 't.missed': 'Minimum missed', 't.fewer': 'Too few wallets', 't.late': 'Not opened in time', 't.done': 'Token is live on Flap', 't.pending': 'If the minimum is reached', 't.nowOpen': 'Now, by anyone',

  'a.title': 'Your envelope', 'a.inside': 'You committed', 'a.put': 'You put in', 'a.nothing': 'Nothing yet', 'a.none': 'Nothing', 'a.secret': 'Sealed', 'a.read': 'Read it back', 'a.readHint': 'Your wallet signs a message to prove the number is yours. No transaction, no gas.',
  'a.howMuch': 'How much of it do you commit?', 'a.change': 'Change the number inside', 'a.publicLine': 'Everyone sees: {v} from your wallet', 'a.secretLine': 'Only you see: {v} of it counts',
  'a.changeLine': 'Everyone sees that you opened your envelope again, not whether the number went up or down.',
  'a.range': 'Between {min} and {max}. What you do not commit comes back to you after the launch.', 'a.max': 'All',
  'a.seal': 'Seal {v} and put the envelope in', 'a.reseal': 'Seal {v} instead', 'a.sealEmpty': 'Enter an amount',
  'a.sealed': 'Your envelope is in. The number inside is encrypted.', 'a.mint': 'Get {v} test USD', 'a.mintHint': 'Your wallet holds {have} test USD and the envelope needs {v}. Test USD is free.',
  'a.noBnb': 'Your wallet holds {have} test BNB. The envelope needs {v} plus gas.',
  'a.creator': 'The creator cannot put in an envelope. A creator deposit is set at the start and is public.', 'a.notYet': 'Envelopes can go in once the window opens.', 'a.connect': 'Connect a wallet to take part.',
  'a.gate': 'You need {v} {sym} to take part. You hold {have}.',
  'a.openTitle': 'Open the total and launch', 'a.openBody': 'Anyone can press this. The contract compares the encrypted total with the minimum, Zama decrypts the result, and the same button launches the token with that proof.',
  'a.open': 'Open the total', 'a.finish': 'Finish the launch', 'a.deadline': 'If nobody does it before {d}, all envelopes go back.',
  'a.claimTitle': 'Take your tokens', 'a.claimBody': 'Tokens and change arrive in your wallet as encrypted balances. The transaction shows that you were paid, not how much.', 'a.claim': 'Claim', 'a.claimAll': 'Pay everyone out', 'a.claimAllHint': '{n} wallets are not paid yet. Anyone can pay for all; tokens only go to their owners.',
  'a.noEnvelope': 'This wallet has no envelope in this launch.',
  'a.holdTitle': 'What you hold, encrypted', 'a.tokens': '{sym} tokens', 'a.cash': 'Change', 'a.readBoth': 'Read my balances',
  'a.takeTokens': 'Take out {sym}', 'a.takeCash': 'Take out change', 'a.takeHint': 'To trade, take tokens out of the sealed balance. The amount you take out becomes public, so take out part of it or wait if you want to keep your share private.', 'a.takeCashHint': 'Taking out all your change at once shows what you committed: envelope minus change.',
  'a.amount': 'Amount to take out', 'a.take': 'Take out {v}', 'a.pendingOut': 'A withdrawal is waiting for its proof', 'a.finishOut': 'Finish it', 'a.nothingLeft': 'Nothing sealed left here.',
  'a.refundTitle': 'Take your envelope back', 'a.refundBody': 'You get {v}, the same as every other wallet, so a refund shows nothing about your number. It needs no decryption.', 'a.refund': 'Take back {v}', 'a.refundAll': 'Refund everyone', 'a.refunded': 'Your envelope was paid back.', 'a.paid': 'Paid out.',
  'a.creatorClaim': 'Take the creator tokens', 'a.creatorLocked': 'Creator tokens are locked until {d}.',
  'a.wayOut': 'The way out', 'a.wayOutBody': 'No launch by {d} means your whole envelope back. No key holder, creator or team can stop that.',

  's.encrypt': 'Encrypting in your browser, up to 20 seconds', 's.permit': 'Sign to let the launch take the envelope', 's.send': 'Confirm in your wallet', 's.wait': 'Waiting for the block', 's.close': 'Comparing the encrypted total with the minimum', 's.decrypt': 'Zama is decrypting the total', 's.decryptOut': 'Zama is decrypting the amount', 's.launch': 'Launching on Flap', 's.read': 'Sign to prove it is yours', 's.done': 'Done', 's.view': 'View transaction', 's.payout': 'Paying out', 's.elapsed': '{n} s',

  'p.title': 'Who can see what', 'p.public': 'Everyone can see', 'p.sealed': 'Stays sealed',
  'p.wallets': 'Which wallets take part, and when', 'p.each': 'Each wallet put in {v}', 'p.range': 'The total is between {lo} and {hi}', 'p.total': 'The total: {v}', 'p.price': 'One price for everyone', 'p.nototal': 'That it did not launch', 'p.late': 'The total, if anyone asks Zama for it: the launch opened it but was not finished in time', 'p.under': 'The total was under {v}',
  'p.amount': 'How much each wallet committed', 'p.sum': 'The total, until the window closes', 'p.sumForever': 'The total, for good', 'p.changed': 'Whether a change went up or down', 'p.payout': 'How many tokens and how much change each wallet got',
  'p.limits': 'What this does not hide', 'p.limits1': 'It hides amounts, not wallets.', 'p.limits2': 'If someone controls every other wallet in a launch, the total gives away yours. That is why a launch needs at least {n} wallets.', 'p.limits3': 'Anything you take out of a sealed balance becomes public.', 'p.limits4': 'Zama’s key holders can decrypt if enough of them act together against the rules. No single one can.',

  'v.title': 'Check the result yourself', 'v.body': 'Your browser asks Zama for the opened total again, has the verifier contract check the signatures, and compares it with what the launch used.', 'v.run': 'Check it', 'v.running': 'Checking', 'v.sig': 'Zama’s signatures are valid for this number', 'v.sum': 'The launch used that number: {v}', 'v.poolNow': 'The launch put {v} into the pool', 'v.burn': 'Nobody holds the pool’s liquidity: {pct}% is burned', 'v.zero': 'The minimum was missed. Zama opened a zero, not the total.', 'v.fail': 'does not match',

  'w.title': 'Wallets in this launch', 'w.sub': 'in the order they came', 'w.wallet': 'Wallet', 'w.env': 'Envelope', 'w.in': 'Committed', 'w.paid': 'Paid', 'w.back': 'Refunded', 'w.you': 'You', 'w.creator': 'Creator', 'w.public': 'public', 'w.no': 'Not yet', 'w.first': 'First {a} of {n} wallets', 'w.all': 'Show all {n}',

  'k.title': 'Token and tax', 'k.tax': 'Trading tax', 'k.taxV': '{b}% buy, {s}% sell, for {d}', 'k.split': 'Tax goes to', 'k.creator': '{p}% creator', 'k.burn': '{p}% buy and burn', 'k.lp': '{p}% liquidity', 'k.supply': 'Supply', 'k.supplyV': '1 billion. Half goes to the wallets, half opens the pool.', 'k.creatorDep': 'Creator deposit', 'k.creatorDepV': '{v}, public, locked until {d}', 'k.none': 'None', 'k.by': 'Creator', 'k.contract': 'Launch contract',
  'r.title': 'Rules', 'r.env': 'Envelope', 'r.min': 'Minimum total', 'r.max': 'Maximum total', 'r.wallets': 'Fewest wallets', 'r.fee': 'Fee', 'r.feeV': '{p}% of the pool, only if it launches', 'r.gate': 'To take part, hold', 'r.admin': 'Admin keys', 'r.adminV': 'None. The contract cannot be changed or paused.',
  'tk.title': 'Token {sym}', 'tk.flap': 'View on Flap', 'tk.scan': 'BscScan', 'tk.sold': 'to the wallets', 'tk.pool': 'into the pool', 'tk.fee': 'fee, {p}%', 'tk.local': 'Local fork: Flap and BscScan do not know this token.',

  'c.title': 'Create a sealed launch', 'c.lead': 'You set the envelope, the minimum and the window. After that nobody can change anything, including you.',
  'c.s1': 'Token', 'c.s2': 'Envelope', 'c.s3': 'Tax', 'c.s4': 'Check', 'c.stepOf': 'Step {n} of 4',
  'c.name': 'Token name', 'c.symbol': 'Symbol', 'c.desc': 'Description', 'c.web': 'Website', 'c.x': 'X link', 'c.tg': 'Telegram', 'c.image': 'Image', 'c.imageHint': 'PNG, JPG, GIF or WebP, up to 5 MB.', 'c.upload': 'Upload to IPFS', 'c.uploading': 'Uploading', 'c.uploaded': 'Uploaded', 'c.demoMeta': 'Use placeholder metadata', 'c.demoMetaHint': 'For test launches: skips the upload.',
  'c.quote': 'Raise in', 'c.usd': 'Test USD', 'c.usdHint': 'Free to mint on BSC testnet.', 'c.bnb': 'Test BNB', 'c.bnbHint': 'Needs a pool of about {v} test BNB at Flap’s price.',
  'c.env': 'Envelope per wallet', 'c.envHint': 'Every wallet puts in exactly this. It is also the most a wallet can commit.', 'c.min': 'Minimum total', 'c.minHint': 'Below this nothing launches. Flap needs at least {v}.', 'c.max': 'Maximum total', 'c.maxHint': 'If more is committed, everyone gets the same share back.', 'c.wallets': 'Fewest wallets', 'c.walletsHint': '3 or more. With few wallets the total says more about each one.',
  'c.window': 'Window', 'c.delay': 'Opens after', 'c.delay0': 'Right away', 'c.min.unit': '{n} minutes', 'c.hour.unit': '{n} hours', 'c.hour1': '1 hour', 'c.day.unit': '{n} days', 'c.day1': '1 day',
  'c.creatorDep': 'Your own deposit', 'c.creatorDepHint': 'Public, at the same price, locked. Leave 0 for none.', 'c.lock': 'Lock, days', 'c.gate': 'Token to hold to take part', 'c.gateMin': 'Amount to hold', 'c.gateBad': 'No token at this address on this network.', 'c.optional': 'optional',
  'c.buy': 'Buy tax %', 'c.sell': 'Sell tax %', 'c.taxDays': 'Tax lasts, days', 'c.toCreator': 'To the creator %', 'c.toBurn': 'Buy and burn %', 'c.toLp': 'To liquidity %', 'c.splitTotal': 'Adds up to {n}%.', 'c.splitHint': 'Must be 100%.', 'c.beneficiary': 'Creator share goes to',
  'c.reach': 'With this envelope at least {n} wallets are needed to reach the minimum.', 'c.salt': 'Token address', 'c.mining': 'Looking for an address that ends in 7777. {n} tries', 'c.mined': 'Found after {n} tries, in your browser.', 'c.pay': 'You pay now', 'c.payHint': 'Flap’s fee to reserve the address{extra}.', 'c.payExtra': ', plus your deposit', 'c.submit': 'Create the launch', 'c.fee': 'We take {p}% of the pool, only if it launches. No launch, no fee.', 'c.preview': 'What wallets will see', 'c.back': 'Back', 'c.next': 'Next',
  'e.name': '1 to 64 characters.', 'e.symbol': '1 to 16 characters.', 'e.meta': 'Upload the image and text first.', 'e.image': 'Choose an image and write a description first.', 'e.env': 'Enter an amount, no more than the maximum total.', 'e.min': 'At least {v}, or Flap will not open the pool.', 'e.max': 'Not below the minimum.', 'e.wallets': 'Between 3 and 10,000.', 'e.tax': 'Between 1 and 10.', 'e.taxDays': 'Between 1 and 3,650 days.', 'e.dep': 'No more than one envelope.', 'e.lock': 'Between 1 and 365 days.', 'e.addr': 'Not an address.', 'e.gateMin': 'Enter an amount.',

  'err.rejected': 'You cancelled it in your wallet.', 'err.NotOpen': 'The window is not open.', 'err.CreatorCannotSeal': 'The creator cannot put in an envelope.', 'err.GateNotMet': 'This wallet does not hold enough of the required token.', 'err.TooEarly': 'Too early.', 'err.TooLate': 'The deadline has passed. Refunds are open.', 'err.WrongStep': 'Someone else already did this step. The page will update.', 'err.CreatorLocked': 'Creator tokens are still locked.', 'err.NothingToClaim': 'Nothing to claim.', 'err.BadConfig': 'The contract refused these terms (code {n}).', 'err.funds': 'Not enough BNB for this and the gas.', 'err.relayer': 'Zama did not answer. Nothing was sent. Try again in a moment.', 'err.UnknownUnwrap': 'This withdrawal was already paid out.',
} as const;
export type SKey = keyof typeof text;

export function s(key: SKey, vars?: Record<string, string | number>): string {
  let out: string = text[key];
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{${k}}`, String(v));
  return out;
}

/** A set length of time, without the empty parts: "7 days", "1 hour", "1d 6h". */
export function span(sec: number): string {
  const d = Math.floor(sec / 86_400), h = Math.floor((sec % 86_400) / 3_600), m = Math.floor((sec % 3_600) / 60);
  if (d && !h && !m) return d === 1 ? s('c.day1') : s('c.day.unit', { n: d });
  if (h && !d && !m) return h === 1 ? s('c.hour1') : s('c.hour.unit', { n: h });
  if (m && !d && !h) return s('c.min.unit', { n: m });
  return [d && `${d}d`, h && `${h}h`, m && `${m}m`].filter(Boolean).join(' ') || `${sec}s`;
}
