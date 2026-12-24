import { useCallback } from 'react';
import { useI18n } from '../i18n/i18n';

/** Strings of the sealed pages. Same voice as i18n/dict.ts; kept apart because only these pages load them. */
const en = {
  'banner.local': 'Local fork of BSC testnet. Test funds only. The Flap contracts are the deployed ones; the encryption is a stand-in, so amounts are not really secret here.',
  'banner.testnet': 'BSC testnet. Test money only. The contracts are unaudited and not on mainnet.',
  'nav.launches': 'Launches', 'nav.try': 'Find the whale', 'nav.proof': 'Proof',
  'banner.try': 'This page is a simulation. The wallets and amounts are made up in your browser and nothing is sent.',

  'wh.title': 'Find the whale', 'wh.lead': 'Five wallets join a token launch. One of them puts in far more than the others. Can you tell which?',
  'wh.sim': 'Simulation, no wallet needed', 'wh.simBody': 'These five wallets are made up. The other pages use the real contracts.',
  'wh.switch': 'Kind of launch', 'wh.public': 'Public launch', 'wh.sealed': 'Sealed launch',
  'wh.hPublic': 'What everyone sees', 'wh.hSealed': 'What everyone sees', 'wh.total': 'total {v} USD', 'wh.totalShut': 'total sealed',
  'wh.whale': 'Whale', 'wh.yours': 'Your pick', 'wh.pick': 'Pick wallet {w}', 'wh.saw': 'Wallet {w} put in {v} USD', 'wh.sawShut': 'Wallet {w} put in one envelope. The amount inside is sealed.',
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
  'pf.contracts': 'Contracts', 'pf.source': 'verified source', 'pf.factory': 'Factory', 'pf.impl': 'Launch contract every launch copies', 'pf.launch': 'Launch', 'pf.window': 'Window closes', 'pf.opened': 'Opened by Zama', 'pf.zero': '0, the minimum was missed', 'pf.token': 'Token', 'pf.pool': 'Pool', 'pf.txs': 'All {n} transactions', 'pf.checkHint': 'Your browser can check Zama’s proof again.', 'pf.openHint': 'Still sealed.', 'pf.never': 'Never opened', 'pf.neverHint': 'Everyone could take the whole envelope back.', 'pf.open': 'Open',
  'pf.not': 'What this does not prove', 'pf.not1': 'The contracts are unaudited.', 'pf.not2': 'Test money has no value, so nobody had a reason to attack these launches.', 'pf.not3': 'Wallet addresses and timing are public.', 'pf.not4': 'The amount in a single envelope can only be checked by its owner, or by someone the owner lets read it.',

  'tw.start': 'Try it with a test wallet', 'tw.startHint': 'Made in this browser, nothing to install. For test money only.', 'tw.name': 'Test wallet', 'tw.warn': 'Its key is stored in this browser. Never send real money to it.',
  'tw.gasBody': 'Your test wallet has no test BNB for gas yet.', 'tw.gas': 'Get free gas', 'tw.address': 'Or send some test BNB yourself:', 's.gas': 'Sending test BNB to your wallet',
  'err.gas.off': 'Free gas is not switched on here. Send some test BNB to the address below.', 'err.gas.used': 'This wallet already got gas or was used before.', 'err.gas.empty': 'The free gas has run out. Send some test BNB to the address below.', 'err.gas.busy': 'The gas could not be sent. Try again in a moment.',

  'sh.title': 'Show my number to someone', 'sh.body': 'One address can then read how much you committed in this launch, until the date you set. It cannot move anything.', 'sh.who': 'Address that may read it', 'sh.long': 'For how long', 'sh.give': 'Let them read it', 'sh.public': 'Everyone can see that you gave access and to whom, but not the number.',
  'sh.active': '{who} can read your number until {d}.', 'sh.link': 'Send them this link:', 'sh.revoke': 'Take it back', 'sh.revokeHint': 'After that they cannot ask for the number again. What they already read, they know.',
  'sw.title': 'Shown to you', 'sw.connect': '{who} sent you this link to show you a number. Connect the wallet they gave access to.', 'sw.body': '{who} lets you read how much they committed.', 'sw.none': '{who} has not given {me} access, or it has ended.', 'sw.read': 'Read it',
  'net.local': 'Local fork', 'net.testnet': 'BSC testnet',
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
  'l.pool': 'The pool', 'l.envelopes': '{n} envelopes', 'l.envelope1': '1 envelope',
  'l.hidden': 'Sealed', 'l.hiddenOf': 'The total is opened\nafter the window', 'l.inTotal': '{q} in total', 'l.fromWallets': 'from {n} wallets',
  'l.missedBig': 'Closed', 'l.missedOf': 'The total was\nnever opened', 'l.lateOf': 'The launch ran\nout of time',
  'note.open': 'Launches if the total is {min} or more and at least {n} wallets take part.', 'note.few': '{n} more wallets needed before this can launch.', 'note.few1': '1 more wallet needed before this can launch.',
  'note.ended': 'The window is over. Anyone can open the total and launch.', 'note.decrypting': 'Waiting for the decrypted total and its proof.',
  'note.launched': 'Everyone paid {price} {q} for 1 million {sym}.', 'note.refunding': 'No launch. Every wallet takes its whole envelope back.', 'note.over': '{pct}% of every commitment was used. The rest is change.',

  'g.you': 'You', 'g.somewhere': 'The total is somewhere in here', 'g.somewhereS': 'Total: in here', 'g.same': 'Same envelope, same price', 'g.wallets': '{n} wallets', 'g.empty': 'No envelopes yet', 'g.emptyOpen': 'Put in the first envelope',
  'g.min': 'min', 'g.max': 'max', 'g.total': '{v} in total', 'g.change': '{v} handed back', 'g.still': 'Who put in what stays sealed', 'g.stillS': 'Shares stay sealed', 'g.back': 'Whole envelopes go back', 'g.backS': 'All go back', 'g.closedL': 'Trench closed', 'g.closedR': 'One price for everyone',
  'g.aria': '{n} wallets each put in an envelope of {e}. The total is between {lo} and {hi} and is still sealed. Minimum {min}, maximum {max}.',
  'g.ariaDone': 'Total {total} from {n} wallets. The amount of each wallet stays sealed.', 'g.ariaBack': '{n} envelopes of {e} go back to their owners.',

  't.created': 'Created', 't.open': 'Envelopes in', 't.total': 'Total opened', 't.launch': 'Launch', 't.refund': 'Refunds', 't.by': 'by {who}', 't.until': 'until {d}', 't.wait': 'Only the sum', 't.missed': 'Minimum missed', 't.fewer': 'Too few wallets', 't.late': 'Not opened in time', 't.done': 'Token is live on Flap', 't.pending': 'If the minimum is reached', 't.nowOpen': 'Now, by anyone',

  'a.title': 'Your envelope', 'a.inside': 'You committed', 'a.put': 'You put in', 'a.nothing': 'Nothing yet', 'a.none': 'Nothing', 'a.secret': 'Sealed', 'a.read': 'Read it back', 'a.readHint': 'Your wallet signs a message to prove the number is yours. No transaction, no gas.',
  'a.howMuch': 'How much of it do you commit?', 'a.change': 'Change the number inside', 'a.publicLine': 'Everyone sees: {v} from your wallet', 'a.secretLine': 'Only you see: {v} of it counts',
  'a.changeLine': 'Everyone sees that you opened your envelope again, not whether the number went up or down.',
  'a.range': 'Between {min} and {max}. What you do not commit comes back to you after the launch.', 'a.max': 'All',
  'a.seal': 'Seal {v} and put the envelope in', 'a.reseal': 'Seal {v} instead', 'a.sealEmpty': 'Enter an amount',
  'a.sealed': 'Your envelope is in. The number inside is encrypted.', 'a.mint': 'Get {v} test USD', 'a.mintHint': 'Your wallet holds {have} test USD and the envelope needs {v}. Test USD is free.',
  'a.noBnb': 'Your wallet holds {have} BNB. The envelope needs {v} plus gas.',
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

  's.encrypt': 'Encrypting in your browser, up to 20 seconds', 's.permit': 'Sign to let the launch take the envelope', 's.send': 'Confirm in your wallet', 's.wait': 'Waiting for the block', 's.close': 'Comparing the encrypted total with the minimum', 's.decrypt': 'Zama is decrypting the total', 's.decryptOut': 'Zama is decrypting the amount', 's.launch': 'Launching on Flap', 's.read': 'Sign to prove it is yours', 's.done': 'Done', 's.view': 'View transaction', 's.payout': 'Paying out',

  'p.title': 'Who can see what', 'p.public': 'Everyone can see', 'p.sealed': 'Stays sealed',
  'p.wallets': 'Which wallets take part, and when', 'p.each': 'Each wallet put in {v}', 'p.range': 'The total is between {lo} and {hi}', 'p.total': 'The total: {v}', 'p.price': 'One price for everyone', 'p.nototal': 'That it did not launch', 'p.late': 'The total, if anyone asks Zama for it: the launch opened it but was not finished in time', 'p.under': 'The total was under {v}',
  'p.amount': 'How much each wallet committed', 'p.sum': 'The total, until the window closes', 'p.sumForever': 'The total, for good', 'p.changed': 'Whether a change went up or down', 'p.payout': 'How many tokens and how much change each wallet got',
  'p.limits': 'What this does not hide', 'p.limits1': 'It hides amounts, not wallets.', 'p.limits2': 'If someone controls every other wallet in a launch, the total gives away yours. That is why a launch needs at least {n} wallets.', 'p.limits3': 'Anything you take out of a sealed balance becomes public.', 'p.limits4': 'Zama’s key holders can decrypt if enough of them act together against the rules. No single one can.',

  'v.title': 'Check the result yourself', 'v.body': 'Your browser asks Zama for the opened total again, has the verifier contract check the signatures, and compares it with what the launch used.', 'v.run': 'Check it', 'v.running': 'Checking', 'v.sig': 'Zama’s signatures are valid for this number', 'v.sum': 'The launch used that number: {v}', 'v.poolNow': 'The launch put {v} into the pool', 'v.burn': 'Nobody holds the pool’s liquidity: {pct}% is burned', 'v.zero': 'The minimum was missed. Zama opened a zero, not the total.', 'v.fail': 'does not match',

  'w.title': 'Wallets in the trench', 'w.sub': 'in the order they came', 'w.wallet': 'Wallet', 'w.env': 'Envelope', 'w.in': 'Committed', 'w.paid': 'Paid', 'w.back': 'Refunded', 'w.you': 'You', 'w.creator': 'Creator', 'w.public': 'public', 'w.no': 'Not yet', 'w.first': 'First {a} of {n} wallets', 'w.all': 'Show all {n}',

  'k.title': 'Token and tax', 'k.tax': 'Trading tax', 'k.taxV': '{b}% buy, {s}% sell, for {d}', 'k.split': 'Tax goes to', 'k.creator': '{p}% creator', 'k.burn': '{p}% buy and burn', 'k.lp': '{p}% liquidity', 'k.supply': 'Supply', 'k.supplyV': '1 billion. Half goes to the wallets, half opens the pool.', 'k.creatorDep': 'Creator deposit', 'k.creatorDepV': '{v}, public, locked until {d}', 'k.none': 'None', 'k.by': 'Creator', 'k.contract': 'Launch contract',
  'r.title': 'Rules', 'r.env': 'Envelope', 'r.min': 'Minimum total', 'r.max': 'Maximum total', 'r.wallets': 'Fewest wallets', 'r.fee': 'Fee', 'r.feeV': '{p}% of the pool, only if it launches', 'r.gate': 'To take part, hold', 'r.admin': 'Admin keys', 'r.adminV': 'None. The contract cannot be changed or paused.',
  'tk.title': 'Token {sym}', 'tk.flap': 'View on Flap', 'tk.scan': 'BscScan', 'tk.sold': 'to the wallets', 'tk.pool': 'into the pool', 'tk.fee': 'fee, {p}%', 'tk.local': 'Local fork: Flap and BscScan do not know this token.',

  'c.title': 'Create a sealed launch', 'c.lead': 'You set the envelope, the minimum and the window. After that nobody can change anything, including you.',
  'c.s1': 'Token', 'c.s2': 'Envelope', 'c.s3': 'Tax', 'c.s4': 'Check', 'c.stepOf': 'Step {n} of 4',
  'c.name': 'Token name', 'c.symbol': 'Symbol', 'c.desc': 'Description', 'c.web': 'Website', 'c.x': 'X link', 'c.tg': 'Telegram', 'c.image': 'Image', 'c.imageHint': 'PNG, JPG, GIF or WebP, up to 5 MB.', 'c.upload': 'Upload to IPFS', 'c.uploading': 'Uploading', 'c.uploaded': 'Uploaded', 'c.demoMeta': 'Use placeholder metadata', 'c.demoMetaHint': 'For test launches: skips the upload.',
  'c.quote': 'Raise in', 'c.usd': 'Test USD', 'c.usdHint': 'Free to mint on BSC testnet.', 'c.bnb': 'BNB', 'c.bnbHint': 'Needs a pool of about {v} BNB at Flap’s price.',
  'c.env': 'Envelope per wallet', 'c.envHint': 'Every wallet puts in exactly this. It is also the most a wallet can commit.', 'c.min': 'Minimum total', 'c.minHint': 'Below this nothing launches. Flap needs at least {v}.', 'c.max': 'Maximum total', 'c.maxHint': 'If more is committed, everyone gets the same share back.', 'c.wallets': 'Fewest wallets', 'c.walletsHint': '3 or more. With few wallets the total says more about each one.',
  'c.window': 'Window', 'c.delay': 'Opens after', 'c.delay0': 'Right away', 'c.min.unit': '{n} minutes', 'c.hour.unit': '{n} hours', 'c.hour1': '1 hour', 'c.day.unit': '{n} days', 'c.day1': '1 day',
  'c.creatorDep': 'Your own deposit', 'c.creatorDepHint': 'Public, at the same price, locked. Leave 0 for none.', 'c.lock': 'Lock, days', 'c.gate': 'Token to hold to take part', 'c.gateMin': 'Amount to hold', 'c.gateBad': 'No token at this address on this network.', 'c.optional': 'optional',
  'c.buy': 'Buy tax %', 'c.sell': 'Sell tax %', 'c.taxDays': 'Tax lasts, days', 'c.toCreator': 'To the creator %', 'c.toBurn': 'Buy and burn %', 'c.toLp': 'To liquidity %', 'c.splitTotal': 'Adds up to {n}%.', 'c.splitHint': 'Must be 100%.', 'c.beneficiary': 'Creator share goes to',
  'c.reach': 'With this envelope at least {n} wallets are needed to reach the minimum.', 'c.salt': 'Token address', 'c.mining': 'Looking for an address that ends in 7777. {n} tries', 'c.mined': 'Found after {n} tries, in your browser.', 'c.pay': 'You pay now', 'c.payHint': 'Flap’s fee to reserve the address{extra}.', 'c.payExtra': ', plus your deposit', 'c.submit': 'Create the launch', 'c.fee': 'We take {p}% of the pool, only if it launches. No launch, no fee.', 'c.preview': 'What wallets will see', 'c.back': 'Back', 'c.next': 'Next',
  'e.name': '1 to 64 characters.', 'e.symbol': '1 to 16 characters.', 'e.meta': 'Upload the image and text first.', 'e.image': 'Choose an image and write a description first.', 'e.env': 'Enter an amount, no more than the maximum total.', 'e.min': 'At least {v}, or Flap will not open the pool.', 'e.max': 'Not below the minimum.', 'e.wallets': 'Between 3 and 10,000.', 'e.tax': 'Between 1 and 10.', 'e.taxDays': 'Between 1 and 3,650 days.', 'e.dep': 'No more than one envelope.', 'e.lock': 'Between 1 and 365 days.', 'e.addr': 'Not an address.', 'e.gateMin': 'Enter an amount.',

  'err.rejected': 'You cancelled it in your wallet.', 'err.NotOpen': 'The window is not open.', 'err.CreatorCannotSeal': 'The creator cannot put in an envelope.', 'err.GateNotMet': 'This wallet does not hold enough of the required token.', 'err.TooEarly': 'Too early.', 'err.TooLate': 'The deadline has passed. Refunds are open.', 'err.WrongStep': 'Someone else already did this step. The page will update.', 'err.CreatorLocked': 'Creator tokens are still locked.', 'err.NothingToClaim': 'Nothing to claim.', 'err.BadConfig': 'The contract refused these terms (code {n}).', 'err.funds': 'Not enough BNB for this and the gas.', 'err.relayer': 'Zama did not answer. Nothing was sent. Try again in a moment.', 'err.UnknownUnwrap': 'This withdrawal was already paid out.',
} as const;
export type SKey = keyof typeof en;

const id: Record<SKey, string> = {
  'banner.local': 'Fork lokal BSC testnet. Dana uji saja. Kontrak Flap-nya asli; enkripsinya tiruan, jadi jumlah di sini tidak benar-benar rahasia.',
  'banner.testnet': 'BSC testnet. Uang uji saja. Kontrak belum diaudit dan belum ada di mainnet.',
  'nav.launches': 'Launch', 'nav.try': 'Cari paus-nya', 'nav.proof': 'Bukti',
  'banner.try': 'Halaman ini simulasi. Wallet dan jumlahnya dibuat di browser kamu dan tidak ada yang dikirim.',

  'wh.title': 'Cari paus-nya', 'wh.lead': 'Lima wallet ikut sebuah launch token. Salah satunya memasukkan jauh lebih banyak dari yang lain. Bisa tahu yang mana?',
  'wh.sim': 'Simulasi, tanpa wallet', 'wh.simBody': 'Lima wallet ini rekaan. Halaman lain memakai kontrak sungguhan.',
  'wh.switch': 'Jenis launch', 'wh.public': 'Launch publik', 'wh.sealed': 'Launch tersegel',
  'wh.hPublic': 'Yang dilihat semua orang', 'wh.hSealed': 'Yang dilihat semua orang', 'wh.total': 'total {v} USD', 'wh.totalShut': 'total tersegel',
  'wh.whale': 'Paus', 'wh.yours': 'Pilihanmu', 'wh.pick': 'Pilih wallet {w}', 'wh.saw': 'Wallet {w} memasukkan {v} USD', 'wh.sawShut': 'Wallet {w} memasukkan satu amplop. Jumlah di dalamnya tersegel.',
  'wh.public.h': 'Sekali lihat langsung tahu', 'wh.public.b': 'Setiap deposit bersifat publik. Bot meniru wallet terbesar, atau menunggu detik terakhir dan masuk setelah tahu isi pool.', 'wh.public.go': 'Segel depositnya',
  'wh.sealed.h': 'Sekarang cari paus-nya', 'wh.sealed.b': 'Launch baru, jumlah baru. Semua orang menyerahkan amplop 1.000 USD yang sama, dan hanya pemiliknya yang tahu berapa yang dihitung. Pilih satu wallet.',
  'wh.guessed.h': 'Benar {w}?', 'wh.guessed.b': 'Window selesai. Totalnya dibuka, {v} USD, dan token diluncurkan dengan satu harga. Siapa memasukkan berapa tetap tersegel. Di launch sungguhan ceritanya selesai di sini: tidak ada yang bisa memberi tahu apakah {w} paus-nya.', 'wh.guessed.go': 'Buka amplopnya', 'wh.onlyHere': 'Hanya bisa di sini, karena wallet-nya rekaan.',
  'wh.shown.h': 'Isi amplop', 'wh.right': 'Kamu memilih {w}, dan {w} memang paus-nya dengan {v} USD. Itu keberuntungan, satu dari lima.', 'wh.wrong': 'Paus-nya {w} dengan {v} USD. Tidak ada apa pun di halaman ini yang bisa memberi tahu kamu.', 'wh.again': 'Bagikan lagi',

  'wc.title': 'Apa bedanya',
  'wc.1': 'Selama masih dibuka', 'wc.1p': 'Semua orang melihat pool bertambah, deposit demi deposit.', 'wc.1s': 'Semua orang melihat jumlah amplop dan rentang lebar untuk totalnya.',
  'wc.2': 'Wallet terbesar', 'wc.2p': 'Langsung kelihatan, jadi ditiru.', 'wc.2s': 'Tidak ditampilkan, sesudahnya juga tidak.',
  'wc.3': 'Saat terbaik untuk bot', 'wc.3p': 'Detik-detik terakhir, ketika isi pool sudah diketahui.', 'wc.3s': 'Tidak ada. Bot ikut tanpa tahu apa-apa, seperti yang lain.',
  'wc.4': 'Kalau minimum tidak tercapai', 'wc.4p': 'Semua orang melihat kurangnya berapa, dan setiap refund menunjukkan jumlah.', 'wc.4s': 'Yang dibuka angka nol. Setiap wallet menerima kembali amplop yang sama.',
  'wc.5': 'Setelah launch', 'wc.5p': 'Setiap bagian terlihat publik selamanya.', 'wc.5s': 'Total dan satu harganya publik. Bagian tiap wallet tidak, sampai tokennya dikeluarkan.',

  'wn.title': 'Sekarang dengan kontrak sungguhan', 'wn.body': 'Untuk ini pun kamu tidak perlu punya wallet. Halaman launch bisa membuat wallet uji di browser kamu dan memberinya uang uji gratis.', 'wn.join': 'Ikut launch tersegel', 'wn.proof': 'Lihat launch di testnet',

  'pf.title': 'Bukti', 'pf.lead': 'Semua launch tersegel di BSC testnet, dibaca langsung dari chain saat halaman ini dibuka. Tidak ada yang berasal dari fork lokal atau simulasi.',
  'pf.local': 'Kamu sedang di fork lokal', 'pf.localBody': 'Halaman ini hanya memuat BSC testnet.', 'pf.toTestnet': 'Pindah ke BSC testnet',
  'pf.none': 'Belum ada launch di testnet', 'pf.noneBody': 'Kontraknya belum ada di BSC testnet. Launch akan muncul sendiri di sini setelah ada.', 'pf.empty': 'Kontraknya sudah ada di BSC testnet, tapi belum ada yang membuat launch.',
  'pf.ours': 'Siapa di balik wallet ini', 'pf.oursBody': 'Launch yang punya daftar transaksi kami jalankan sendiri dengan wallet uji kami. Itu menunjukkan kontraknya bekerja, bukan bahwa orang memakainya.',
  'pf.contracts': 'Kontrak', 'pf.source': 'kode terverifikasi', 'pf.factory': 'Factory', 'pf.impl': 'Kontrak launch yang disalin setiap launch', 'pf.launch': 'Launch', 'pf.window': 'Window ditutup', 'pf.opened': 'Dibuka oleh Zama', 'pf.zero': '0, minimum tidak tercapai', 'pf.token': 'Token', 'pf.pool': 'Pool', 'pf.txs': 'Semua {n} transaksi', 'pf.checkHint': 'Browser kamu bisa memeriksa lagi bukti dari Zama.', 'pf.openHint': 'Masih tersegel.', 'pf.never': 'Tidak pernah dibuka', 'pf.neverHint': 'Semua orang bisa mengambil amplopnya utuh.', 'pf.open': 'Buka',
  'pf.not': 'Yang tidak dibuktikan di sini', 'pf.not1': 'Kontraknya belum diaudit.', 'pf.not2': 'Uang uji tidak bernilai, jadi tidak ada yang punya alasan menyerang launch ini.', 'pf.not3': 'Alamat wallet dan waktunya publik.', 'pf.not4': 'Isi satu amplop hanya bisa diperiksa pemiliknya, atau orang yang diizinkan pemiliknya.',

  'tw.start': 'Coba dengan wallet uji', 'tw.startHint': 'Dibuat di browser ini, tanpa memasang apa pun. Hanya untuk uang uji.', 'tw.name': 'Wallet uji', 'tw.warn': 'Kuncinya disimpan di browser ini. Jangan pernah kirim uang sungguhan ke sini.',
  'tw.gasBody': 'Wallet uji kamu belum punya BNB uji untuk gas.', 'tw.gas': 'Ambil gas gratis', 'tw.address': 'Atau kirim sendiri BNB uji:', 's.gas': 'Mengirim BNB uji ke wallet kamu',
  'err.gas.off': 'Gas gratis tidak dinyalakan di sini. Kirim BNB uji ke alamat di bawah.', 'err.gas.used': 'Wallet ini sudah pernah menerima gas atau sudah pernah dipakai.', 'err.gas.empty': 'Gas gratisnya habis. Kirim BNB uji ke alamat di bawah.', 'err.gas.busy': 'Gas gagal dikirim. Coba lagi sebentar lagi.',

  'sh.title': 'Tunjukkan angka saya ke seseorang', 'sh.body': 'Satu alamat bisa membaca berapa yang kamu pakai di launch ini, sampai tanggal yang kamu tentukan. Alamat itu tidak bisa memindahkan apa pun.', 'sh.who': 'Alamat yang boleh membaca', 'sh.long': 'Berapa lama', 'sh.give': 'Izinkan membaca', 'sh.public': 'Semua orang bisa melihat bahwa kamu memberi izin dan kepada siapa, tapi bukan angkanya.',
  'sh.active': '{who} bisa membaca angkamu sampai {d}.', 'sh.link': 'Kirim link ini ke dia:', 'sh.revoke': 'Cabut izinnya', 'sh.revokeHint': 'Setelah itu dia tidak bisa meminta angkanya lagi. Yang sudah dibaca tetap dia ketahui.',
  'sw.title': 'Ditunjukkan ke kamu', 'sw.connect': '{who} mengirim link ini untuk menunjukkan sebuah angka. Hubungkan wallet yang diberi izin.', 'sw.body': '{who} mengizinkan kamu membaca berapa yang dia pakai.', 'sw.none': '{who} belum memberi izin ke {me}, atau izinnya sudah berakhir.', 'sw.read': 'Baca',
  'net.local': 'Fork lokal', 'net.testnet': 'BSC testnet',
  'wallet.demo': 'Demo {n}', 'wallet.useDemo': 'Pakai wallet demo', 'wallet.treasury': 'kas',
  'tools.title': 'Alat fork', 'tools.move': 'Majukan waktu chain', 'tools.moved': 'Waktu chain maju {d}.',

  'list.title': 'Launch tersegel',
  'list.lead': 'Semua wallet memasukkan amplop yang sama besar. Berapa yang kamu pakai dari amplop itu dienkripsi di browser kamu: peserta lain, kreator, dan kami tidak bisa membacanya. Setelah window ditutup hanya totalnya yang dibuka, dan semua orang mendapat harga yang sama.',
  'list.create': 'Buat launch tersegel', 'list.empty': 'Belum ada launch tersegel', 'list.emptyBody': 'Buat yang pertama.',
  'list.none': 'Belum di-deploy di jaringan ini', 'list.noneBody': 'Launch tersegel bisa dibuat dan diikuti di sini setelah kontraknya ada di jaringan ini.',
  'list.col.launch': 'Launch', 'list.col.state': 'Status', 'list.col.pool': 'Pool', 'list.col.wallets': 'Amplop', 'list.col.time': 'Waktu',
  'list.sealedTotal': 'Total tersegel', 'list.each': '{v} per wallet', 'list.opened': 'total {v}', 'list.never': 'Total tidak pernah dibuka',
  'list.opensIn': 'Dibuka dalam', 'list.closesIn': 'Ditutup dalam', 'list.closed': 'Ditutup', 'list.more': 'Menampilkan {n} terbaru dari {total}.',
  'list.fig.launches': 'launch tersegel', 'list.fig.envelopes': 'amplop masuk', 'list.fig.launched': 'sudah launch di Flap',

  'how.1': 'Amplop sama untuk semua', 'how.1b': 'Setiap wallet memasukkan jumlah yang sama, jadi deposit tidak menunjukkan apa pun tentang kamu.',
  'how.2': 'Angkamu dienkripsi', 'how.2b': 'Kamu memilih berapa dari isi amplop yang dipakai. Angka itu keluar dari browser dalam keadaan terenkripsi, dan bisa diubah sampai window ditutup.',
  'how.3': 'Hanya total yang dibuka', 'how.3b': 'Pemegang kunci Zama mendekripsi satu angka setelah window. Kalau minimum tidak tercapai, yang dibuka adalah nol dan totalnya tertutup selamanya.',
  'how.4': 'Satu launch, satu harga', 'how.4b': 'Satu transaksi membuat token dan pool-nya di Flap. Token dan kembalian dibayar dalam keadaan terenkripsi.',

  'st.upcoming': 'Belum dibuka', 'st.open': 'Dibuka', 'st.ended': 'Siap dibuka', 'st.decrypting': 'Membuka total', 'st.launched': 'Sudah launch', 'st.refunding': 'Refund dibuka',

  'l.back': 'Launch tersegel', 'l.notFound': 'Ini bukan launch tersegel', 'l.notFoundBody': 'Alamat ini tidak dibuat oleh factory kami. Jangan kirim apa pun ke sana.',
  'l.opensIn': 'Dibuka dalam', 'l.closesIn': 'Ditutup dalam', 'l.closed': 'Window ditutup', 'l.window': 'Window {d}', 'l.tax': 'Pajak {b}% / {s}%', 'l.sealed': 'Launch tersegel',
  'l.pool': 'Pool', 'l.envelopes': '{n} amplop', 'l.envelope1': '1 amplop',
  'l.hidden': 'Tersegel', 'l.hiddenOf': 'Total dibuka\nsetelah window', 'l.inTotal': 'total {q}', 'l.fromWallets': 'dari {n} wallet',
  'l.missedBig': 'Tertutup', 'l.missedOf': 'Totalnya tidak\npernah dibuka', 'l.lateOf': 'Waktu untuk\nlaunch habis',
  'note.open': 'Launch kalau total mencapai {min} atau lebih dan sedikitnya {n} wallet ikut.', 'note.few': 'Butuh {n} wallet lagi supaya bisa launch.', 'note.few1': 'Butuh 1 wallet lagi supaya bisa launch.',
  'note.ended': 'Window selesai. Siapa pun bisa membuka total dan meluncurkan token.', 'note.decrypting': 'Menunggu total yang didekripsi beserta buktinya.',
  'note.launched': 'Semua orang membayar {price} {q} untuk 1 juta {sym}.', 'note.refunding': 'Tidak launch. Setiap wallet mengambil kembali amplopnya utuh.', 'note.over': '{pct}% dari setiap angka terpakai. Sisanya jadi kembalian.',

  'g.you': 'Kamu', 'g.somewhere': 'Totalnya ada di rentang ini', 'g.somewhereS': 'Total: di sini', 'g.same': 'Amplop sama, harga sama', 'g.wallets': '{n} wallet', 'g.empty': 'Belum ada amplop', 'g.emptyOpen': 'Masukkan amplop pertama',
  'g.min': 'min', 'g.max': 'maks', 'g.total': 'total {v}', 'g.change': '{v} dikembalikan', 'g.still': 'Siapa memasukkan berapa tetap tersegel', 'g.stillS': 'Bagian tetap tersegel', 'g.back': 'Amplop kembali utuh', 'g.backS': 'Semua kembali', 'g.closedL': 'Parit ditutup', 'g.closedR': 'Satu harga untuk semua',
  'g.aria': '{n} wallet masing-masing memasukkan amplop {e}. Totalnya antara {lo} dan {hi} dan masih tersegel. Minimum {min}, maksimum {max}.',
  'g.ariaDone': 'Total {total} dari {n} wallet. Jumlah tiap wallet tetap tersegel.', 'g.ariaBack': '{n} amplop berisi {e} kembali ke pemiliknya.',

  't.created': 'Dibuat', 't.open': 'Amplop masuk', 't.total': 'Total dibuka', 't.launch': 'Launch', 't.refund': 'Refund', 't.by': 'oleh {who}', 't.until': 'sampai {d}', 't.wait': 'Hanya jumlahnya', 't.missed': 'Minimum tidak tercapai', 't.fewer': 'Wallet terlalu sedikit', 't.late': 'Tidak dibuka tepat waktu', 't.done': 'Token sudah ada di Flap', 't.pending': 'Kalau minimum tercapai', 't.nowOpen': 'Sekarang, oleh siapa pun',

  'a.title': 'Amplop kamu', 'a.inside': 'Angka di dalamnya', 'a.put': 'Kamu masukkan', 'a.nothing': 'Belum ada', 'a.none': 'Tidak ada', 'a.secret': 'Tersegel', 'a.read': 'Baca lagi', 'a.readHint': 'Wallet kamu menandatangani pesan untuk membuktikan angka itu milikmu. Bukan transaksi, tanpa gas.',
  'a.howMuch': 'Berapa yang mau kamu pakai?', 'a.change': 'Ubah angka di dalamnya', 'a.publicLine': 'Semua orang melihat: {v} dari wallet kamu', 'a.secretLine': 'Hanya kamu yang tahu: {v} yang dihitung',
  'a.changeLine': 'Semua orang melihat kamu membuka amplop lagi, tapi tidak tahu angkanya naik atau turun.',
  'a.range': 'Antara {min} dan {max}. Yang tidak kamu pakai kembali setelah launch.', 'a.max': 'Semua',
  'a.seal': 'Segel {v} dan masukkan amplop', 'a.reseal': 'Ganti jadi {v}', 'a.sealEmpty': 'Isi jumlahnya',
  'a.sealed': 'Amplop kamu sudah masuk. Angka di dalamnya terenkripsi.', 'a.mint': 'Ambil {v} USD uji', 'a.mintHint': 'Wallet kamu punya {have} USD uji, sedangkan amplop butuh {v}. USD uji gratis.',
  'a.noBnb': 'Wallet kamu punya {have} BNB. Amplop butuh {v} ditambah gas.',
  'a.creator': 'Kreator tidak bisa memasukkan amplop. Deposit kreator ditetapkan di awal dan bersifat publik.', 'a.notYet': 'Amplop bisa dimasukkan setelah window dibuka.', 'a.connect': 'Hubungkan wallet untuk ikut.',
  'a.gate': 'Kamu perlu {v} {sym} untuk ikut. Kamu punya {have}.',
  'a.openTitle': 'Buka total dan launch', 'a.openBody': 'Siapa pun boleh menekan ini. Kontrak membandingkan total terenkripsi dengan minimum, Zama mendekripsi hasilnya, lalu tombol yang sama meluncurkan token dengan bukti itu.',
  'a.open': 'Buka totalnya', 'a.finish': 'Selesaikan launch', 'a.deadline': 'Kalau tidak ada yang melakukannya sebelum {d}, semua amplop kembali.',
  'a.claimTitle': 'Ambil token kamu', 'a.claimBody': 'Token dan kembalian masuk ke wallet sebagai saldo terenkripsi. Transaksinya menunjukkan kamu sudah dibayar, bukan jumlahnya.', 'a.claim': 'Klaim', 'a.claimAll': 'Bayar semua orang', 'a.claimAllHint': '{n} wallet belum dibayar. Siapa pun bisa membayarkan untuk semua; token hanya masuk ke pemiliknya.',
  'a.noEnvelope': 'Wallet ini tidak punya amplop di launch ini.',
  'a.holdTitle': 'Milik kamu, terenkripsi', 'a.tokens': 'Token {sym}', 'a.cash': 'Kembalian', 'a.readBoth': 'Baca saldo saya',
  'a.takeTokens': 'Keluarkan {sym}', 'a.takeCash': 'Keluarkan kembalian', 'a.takeHint': 'Untuk trading, keluarkan token dari saldo tersegel. Jumlah yang dikeluarkan jadi publik, jadi keluarkan sebagian atau tunggu dulu kalau bagianmu mau tetap rahasia.', 'a.takeCashHint': 'Mengeluarkan semua kembalian sekaligus menunjukkan angkamu: amplop dikurangi kembalian.',
  'a.amount': 'Jumlah yang dikeluarkan', 'a.take': 'Keluarkan {v}', 'a.pendingOut': 'Ada penarikan yang menunggu bukti', 'a.finishOut': 'Selesaikan', 'a.nothingLeft': 'Tidak ada saldo tersegel lagi.',
  'a.refundTitle': 'Ambil kembali amplop kamu', 'a.refundBody': 'Kamu menerima {v}, sama seperti wallet lain, jadi refund tidak menunjukkan apa pun tentang angkamu. Tidak perlu dekripsi.', 'a.refund': 'Ambil kembali {v}', 'a.refundAll': 'Refund semua orang', 'a.refunded': 'Amplop kamu sudah dikembalikan.', 'a.paid': 'Sudah dibayar.',
  'a.creatorClaim': 'Ambil token kreator', 'a.creatorLocked': 'Token kreator terkunci sampai {d}.',
  'a.wayOut': 'Jalan keluar', 'a.wayOutBody': 'Kalau tidak launch sampai {d}, amplop kamu kembali utuh. Pemegang kunci, kreator, dan tim tidak bisa menghalanginya.',

  's.encrypt': 'Mengenkripsi di browser kamu, paling lama 20 detik', 's.permit': 'Tanda tangani supaya launch bisa mengambil amplop', 's.send': 'Konfirmasi di wallet', 's.wait': 'Menunggu blok', 's.close': 'Membandingkan total terenkripsi dengan minimum', 's.decrypt': 'Zama sedang mendekripsi total', 's.decryptOut': 'Zama sedang mendekripsi jumlahnya', 's.launch': 'Meluncurkan di Flap', 's.read': 'Tanda tangani sebagai bukti milikmu', 's.done': 'Selesai', 's.view': 'Lihat transaksi', 's.payout': 'Membayar',

  'p.title': 'Siapa bisa melihat apa', 'p.public': 'Semua orang bisa melihat', 'p.sealed': 'Tetap tersegel',
  'p.wallets': 'Wallet mana yang ikut, dan kapan', 'p.each': 'Setiap wallet memasukkan {v}', 'p.range': 'Totalnya antara {lo} dan {hi}', 'p.total': 'Totalnya: {v}', 'p.price': 'Satu harga untuk semua', 'p.nototal': 'Bahwa launch tidak terjadi', 'p.late': 'Totalnya, kalau ada yang memintanya ke Zama: launch sudah membukanya tapi tidak selesai tepat waktu', 'p.under': 'Totalnya di bawah {v}',
  'p.amount': 'Berapa yang dipakai setiap wallet', 'p.sum': 'Totalnya, sampai window ditutup', 'p.sumForever': 'Totalnya, selamanya', 'p.changed': 'Apakah perubahan angka naik atau turun', 'p.payout': 'Berapa token dan kembalian yang diterima setiap wallet',
  'p.limits': 'Yang tidak disembunyikan', 'p.limits1': 'Yang disembunyikan jumlahnya, bukan wallet-nya.', 'p.limits2': 'Kalau satu orang menguasai semua wallet lain di sebuah launch, totalnya membocorkan angkamu. Karena itu launch butuh sedikitnya {n} wallet.', 'p.limits3': 'Apa pun yang kamu keluarkan dari saldo tersegel jadi publik.', 'p.limits4': 'Pemegang kunci Zama bisa mendekripsi kalau cukup banyak dari mereka bersekongkol melanggar aturan. Satu orang saja tidak bisa.',

  'v.title': 'Periksa hasilnya sendiri', 'v.body': 'Browser kamu meminta lagi total yang dibuka ke Zama, meminta kontrak verifier memeriksa tanda tangannya, lalu membandingkannya dengan angka yang dipakai launch.', 'v.run': 'Periksa', 'v.running': 'Memeriksa', 'v.sig': 'Tanda tangan Zama sah untuk angka ini', 'v.sum': 'Launch memakai angka itu: {v}', 'v.poolNow': 'Launch memasukkan {v} ke pool', 'v.burn': 'Tidak ada yang memegang likuiditas pool: {pct}% dibakar', 'v.zero': 'Minimum tidak tercapai. Zama membuka angka nol, bukan totalnya.', 'v.fail': 'tidak cocok',

  'w.title': 'Wallet di dalam parit', 'w.sub': 'menurut urutan masuk', 'w.wallet': 'Wallet', 'w.env': 'Amplop', 'w.in': 'Dipakai', 'w.paid': 'Dibayar', 'w.back': 'Dikembalikan', 'w.you': 'Kamu', 'w.creator': 'Kreator', 'w.public': 'publik', 'w.no': 'Belum', 'w.first': '{a} dari {n} wallet pertama', 'w.all': 'Tampilkan semua {n}',

  'k.title': 'Token dan pajak', 'k.tax': 'Pajak trading', 'k.taxV': 'beli {b}%, jual {s}%, selama {d}', 'k.split': 'Pajak masuk ke', 'k.creator': '{p}% kreator', 'k.burn': '{p}% beli lalu bakar', 'k.lp': '{p}% likuiditas', 'k.supply': 'Suplai', 'k.supplyV': '1 miliar. Separuh untuk peserta, separuh membuka pool.', 'k.creatorDep': 'Deposit kreator', 'k.creatorDepV': '{v}, publik, terkunci sampai {d}', 'k.none': 'Tidak ada', 'k.by': 'Kreator', 'k.contract': 'Kontrak launch',
  'r.title': 'Aturan', 'r.env': 'Amplop', 'r.min': 'Total minimum', 'r.max': 'Total maksimum', 'r.wallets': 'Wallet paling sedikit', 'r.fee': 'Biaya', 'r.feeV': '{p}% dari pool, hanya kalau launch', 'r.gate': 'Untuk ikut, pegang', 'r.admin': 'Kunci admin', 'r.adminV': 'Tidak ada. Kontraknya tidak bisa diubah atau dihentikan.',
  'tk.title': 'Token {sym}', 'tk.flap': 'Lihat di Flap', 'tk.scan': 'BscScan', 'tk.sold': 'untuk peserta', 'tk.pool': 'masuk ke pool', 'tk.fee': 'biaya, {p}%', 'tk.local': 'Fork lokal: Flap dan BscScan tidak mengenal token ini.',

  'c.title': 'Buat launch tersegel', 'c.lead': 'Kamu menentukan amplop, minimum, dan window. Setelah itu tidak ada yang bisa mengubahnya, termasuk kamu.',
  'c.s1': 'Token', 'c.s2': 'Amplop', 'c.s3': 'Pajak', 'c.s4': 'Periksa', 'c.stepOf': 'Langkah {n} dari 4',
  'c.name': 'Nama token', 'c.symbol': 'Simbol', 'c.desc': 'Deskripsi', 'c.web': 'Website', 'c.x': 'Link X', 'c.tg': 'Telegram', 'c.image': 'Gambar', 'c.imageHint': 'PNG, JPG, GIF, atau WebP, maksimal 5 MB.', 'c.upload': 'Unggah ke IPFS', 'c.uploading': 'Mengunggah', 'c.uploaded': 'Terunggah', 'c.demoMeta': 'Pakai metadata contoh', 'c.demoMetaHint': 'Untuk launch uji: tanpa unggah.',
  'c.quote': 'Kumpulkan dalam', 'c.usd': 'USD uji', 'c.usdHint': 'Bisa dicetak gratis di BSC testnet.', 'c.bnb': 'BNB', 'c.bnbHint': 'Butuh pool sekitar {v} BNB menurut harga Flap.',
  'c.env': 'Amplop per wallet', 'c.envHint': 'Setiap wallet memasukkan tepat sebesar ini. Ini juga batas paling banyak yang bisa dipakai satu wallet.', 'c.min': 'Total minimum', 'c.minHint': 'Di bawah ini tidak ada launch. Flap butuh sedikitnya {v}.', 'c.max': 'Total maksimum', 'c.maxHint': 'Kalau lebih, semua orang menerima kembalian dengan porsi yang sama.', 'c.wallets': 'Wallet paling sedikit', 'c.walletsHint': '3 atau lebih. Kalau wallet sedikit, totalnya lebih banyak bercerita tentang masing-masing.',
  'c.window': 'Window', 'c.delay': 'Dibuka setelah', 'c.delay0': 'Langsung', 'c.min.unit': '{n} menit', 'c.hour.unit': '{n} jam', 'c.hour1': '1 jam', 'c.day.unit': '{n} hari', 'c.day1': '1 hari',
  'c.creatorDep': 'Deposit kamu sendiri', 'c.creatorDepHint': 'Publik, harga sama, terkunci. Isi 0 kalau tidak ada.', 'c.lock': 'Kunci, hari', 'c.gate': 'Token yang harus dipegang peserta', 'c.gateMin': 'Jumlah yang dipegang', 'c.gateBad': 'Tidak ada token di alamat ini pada jaringan ini.', 'c.optional': 'opsional',
  'c.buy': 'Pajak beli %', 'c.sell': 'Pajak jual %', 'c.taxDays': 'Lama pajak, hari', 'c.toCreator': 'Ke kreator %', 'c.toBurn': 'Beli lalu bakar %', 'c.toLp': 'Ke likuiditas %', 'c.splitTotal': 'Jumlahnya {n}%.', 'c.splitHint': 'Harus 100%.', 'c.beneficiary': 'Bagian kreator masuk ke',
  'c.reach': 'Dengan amplop ini butuh sedikitnya {n} wallet untuk mencapai minimum.', 'c.salt': 'Alamat token', 'c.mining': 'Mencari alamat yang berakhiran 7777. {n} percobaan', 'c.mined': 'Ketemu setelah {n} percobaan, di browser kamu.', 'c.pay': 'Kamu bayar sekarang', 'c.payHint': 'Biaya Flap untuk memesan alamat{extra}.', 'c.payExtra': ', ditambah deposit kamu', 'c.submit': 'Buat launch', 'c.fee': 'Kami mengambil {p}% dari pool, hanya kalau launch. Tidak launch, tidak ada biaya.', 'c.preview': 'Yang akan dilihat peserta', 'c.back': 'Kembali', 'c.next': 'Lanjut',
  'e.name': '1 sampai 64 karakter.', 'e.symbol': '1 sampai 16 karakter.', 'e.meta': 'Unggah gambar dan teksnya dulu.', 'e.image': 'Pilih gambar dan tulis deskripsi dulu.', 'e.env': 'Isi jumlah, tidak lebih dari total maksimum.', 'e.min': 'Sedikitnya {v}, kalau tidak Flap tidak mau membuka pool.', 'e.max': 'Tidak boleh di bawah minimum.', 'e.wallets': 'Antara 3 dan 10.000.', 'e.tax': 'Antara 1 dan 10.', 'e.taxDays': 'Antara 1 dan 3.650 hari.', 'e.dep': 'Tidak lebih dari satu amplop.', 'e.lock': 'Antara 1 dan 365 hari.', 'e.addr': 'Bukan alamat.', 'e.gateMin': 'Isi jumlahnya.',

  'err.rejected': 'Kamu membatalkannya di wallet.', 'err.NotOpen': 'Window tidak sedang dibuka.', 'err.CreatorCannotSeal': 'Kreator tidak bisa memasukkan amplop.', 'err.GateNotMet': 'Wallet ini tidak memegang cukup token yang disyaratkan.', 'err.TooEarly': 'Terlalu awal.', 'err.TooLate': 'Batas waktunya lewat. Refund dibuka.', 'err.WrongStep': 'Orang lain sudah melakukan langkah ini. Halaman akan diperbarui.', 'err.CreatorLocked': 'Token kreator masih terkunci.', 'err.NothingToClaim': 'Tidak ada yang bisa diklaim.', 'err.BadConfig': 'Kontrak menolak syarat ini (kode {n}).', 'err.funds': 'BNB tidak cukup untuk ini dan gas-nya.', 'err.relayer': 'Zama tidak menjawab. Tidak ada yang terkirim. Coba lagi sebentar lagi.', 'err.UnknownUnwrap': 'Penarikan ini sudah dibayar.',
};

export type S = (key: SKey, vars?: Record<string, string | number>) => string;
export function useS(): { s: S; lang: 'en' | 'id' } {
  const { lang } = useI18n();
  const s = useCallback<S>((key, vars) => {
    let out: string = (lang === 'id' ? id : en)[key];
    if (vars) for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{${k}}`, String(v));
    return out;
  }, [lang]);
  return { s, lang };
}

/** A set length of time, without the empty parts: "7 days", "1 hour", "1d 6h". */
export function span(s: S, sec: number): string {
  const d = Math.floor(sec / 86_400), h = Math.floor((sec % 86_400) / 3_600), m = Math.floor((sec % 3_600) / 60);
  if (d && !h && !m) return d === 1 ? s('c.day1') : s('c.day.unit', { n: d });
  if (h && !d && !m) return h === 1 ? s('c.hour1') : s('c.hour.unit', { n: h });
  if (m && !d && !h) return s('c.min.unit', { n: m });
  return [d && `${d}d`, h && `${h}h`, m && `${m}m`].filter(Boolean).join(' ') || `${sec}s`;
}
