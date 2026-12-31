// ---------- OPTIONAL STEPS: a cot in our room, his own room ----------
const COT=[
[['Hello, cot',['Put the cot in your room on Leo\'s side, mattress at the lowest setting','Play and read in it by day first','He falls asleep there with your hand on him. After a waking he may come back in with you']],
 ['Ahoj, postýlko',['Postavte postýlku do vaší ložnice na Leovu stranu, matraci úplně dolů','Nejdřív si v ní přes den hrajte a čtěte','Usíná tam s vaší rukou na sobě. Když se vzbudí, může zpátky k vám']]],
[['The first half of the night',['Every night starts in the cot','After a waking, try the cot once, then your bed if needed','If he tries to climb out, stop using the cot and move to a low bed or floor mattress']],
 ['První půlka noci',['Každý večer začíná v postýlce','Po probuzení zkuste jednou postýlku a pak klidně vaši postel','Když zkouší přelézat, postýlku už nepoužívejte a dejte mu nízkou postel nebo matraci na zem']]],
[['Your hand rests',['Lie in your own bed next to him instead of leaning in','Hum, then go quiet','Nina does one night, so it is not only a Leo thing']],
 ['Ruka odpočívá',['Místo naklánění si lehněte do své postele vedle něj','Broukejte a pak ztichněte','Jeden večer to udělá Nina, ať to není jen Leova věc']]],
[['Most of the night',['Settle him back in the cot after each waking','Morning cuddles in your bed still count','Decide together if this is where you stop. It is a fine place to stop']],
 ['Většina noci',['Po každém probuzení ho uložte zpátky do postýlky','Ranní mazlení ve vaší posteli pořád platí','Rozhodněte spolu, jestli tady skončíte. Je to dobré místo, kde skončit']]]];
const STAY=[
[['One bed, on purpose',['Staying in one bed for now is a plan, not a failure','Check for gaps by the wall and at the edge of the bed','Keep the same five steps every night']],
 ['Jedna postel, schválně',['Zůstat zatím v jedné posteli je plán, ne selhání','Zkontrolujte mezery u zdi a okraj postele','Držte každý večer stejných pět kroků']]],
[['Nina\'s free evening',['Nina is out for one whole bedtime','Leo sends one message at the end, not ten during','Put the next free evening in the calendar']],
 ['Ninin volný večer',['Nina je celý jeden večer pryč','Leo pošle jednu zprávu na konci, ne deset během','Další volný večer si dejte do kalendáře']]],
[['Naps with Leo',['Both weekend naps start at home with Leo','Pram only as a backup','Same lullaby, same phrase as at night']],
 ['Spánek s Leem',['Oba víkendové spánky začínají doma s Leem','Kočárek jen jako záloha','Stejná ukolébavka a stejná věta jako večer']]],
[['A little less help',['Lie close, but keep your hands still','Hum instead of patting','If it gets hard, go back. There is no hurry']],
 ['O trochu míň pomoci',['Ležte blízko, ale ruce nechte v klidu','Místo hlazení broukejte','Když je to těžké, vraťte se. Není kam spěchat']]],
[['A night away',['Take the five steps, the lullaby and one toy somewhere else','Leo does the first bedtime there','Expect one wobbly night']],
 ['Noc jinde',['Vezměte pět kroků, ukolébavku a jednu hračku jinam','První večer tam uspává Leo','Počítejte s jednou neklidnou nocí']]],
[['A guest at bedtime',['A grandparent or trusted friend reads the bedtime book','You stay in the next room','Leo or Nina does the last part as usual']],
 ['Host u uspávání',['Knížku před spaním přečte prarodič nebo blízký kamarád','Vy zůstanete ve vedlejším pokoji','Konec udělá jako vždy Leo nebo Nina']]],
[['Sleep away from our bed',['If nursery is likely, ask how they do naps','Practise one rest on a blanket on the floor, with you beside him','Use the same sleepy phrase as at night']],
 ['Odpočinek mimo naši postel',['Jestli to vypadá na školku, zeptejte se, jak tam děti spí','Zkuste jeden odpočinek na dece na zemi, vy vedle něj','Použijte stejnou ospalou větu jako večer']]],
[['Holding steady',['No new sleep steps from here','Take turns having an evening off','If you travel, take the five steps with you']],
 ['Držíme kurz',['Odteď žádné nové kroky se spaním','Střídejte se v tom, kdo má volný večer','Když cestujete, vezměte pět kroků s sebou']]]];
// which own-room weeks to use when there are only n of them
const RPICK={4:[0,2,5,7],5:[0,2,4,6,7],6:[0,1,2,4,6,7],7:[0,1,2,3,5,6,7],8:[0,1,2,3,4,5,6,7]};
const OPTS={
cot:{n:['A cot in your room','Postýlka u vás v ložnici'],q:['A cot in your room?','Postýlka u vás v ložnici?'],s:'cot',p:['He stays in your room but gets his own space. If he climbs, use a low bed or a mattress on the floor instead. There is no age when he must leave your bed.','Zůstane u vás v pokoji, ale bude mít svoje místo. Když přelézá, dejte mu radši nízkou postel nebo matraci na zem. Žádný věk, kdy by musel z vaší postele, neexistuje.'],r:['bedshare','cotbed']},
room:{n:['His own room','Vlastní pokojíček'],q:['His own room?','Vlastní pokojíček?'],s:'bed',p:['A bigger step: nights in his own room, with a parent beside him until he is used to it. It can wait, or not happen at all this year.','Větší krok: noci ve vlastním pokoji a jeden z vás vedle něj, než si zvykne. Může počkat a letos klidně nemusí být vůbec.'],r:['bedshare','sleep','room']}};
// text for months that change with your choices
const TM={
cot:{s:'cot',t:['A cot beside you','Postýlka vedle vás'],w:['Four gentle weeks with a cot in your room. You chose this one, and you can stop at any time.','Čtyři klidné týdny s postýlkou u vás v ložnici. Vybrali jste si to a kdykoli můžete přestat.'],l:['He falls asleep in the cot with a hand on him or your voice nearby.','Usne v postýlce s rukou na sobě nebo s vaším hlasem poblízku.'],b:['He hates it? Go back to your bed for a few weeks, or drop it. Nothing is lost.','Nesnáší ji? Vraťte se na pár týdnů do vaší postele, nebo to pusťte. Nic se neděje.'],y:['By now he falls asleep with either of you, so the only new thing is the place.','Teď už umí usnout s kýmkoli z vás, takže nové je jen místo.'],r:['cotbed','sleep']},
stay1:{s:'flower',t:['Summer together','Léto spolu'],w:['You all sleep in one room. Leo keeps his nights and naps, and Nina gets free evenings.','Spíte všichni v jednom pokoji. Leo si drží své večery i denní spánek a Nina má volné večery.'],l:['Nina can be out for a whole bedtime and nobody minds.','Nina může být celý večer pryč a nikomu to nevadí.'],b:['Changed your mind about the cot or his room? Open the Year page and switch it on.','Rozmysleli jste si postýlku nebo pokojíček? Na stránce Rok to zapnete.'],y:['The two goals that matter most are done or nearly done. Summer is for making them easy.','Dva nejdůležitější cíle máte hotové nebo skoro hotové. Léto je na to, aby šly lehce.'],r:['bedshare','bed']},
stay2:{s:'bike',t:['Ready for something new','Připravení na něco nového'],w:['Nothing changes at night. By day he practises being looked after by other people he trusts.','V noci se nic nemění. Přes den si zkouší být s jinými lidmi, kterým věří.'],l:['He is happy for an hour with someone other than you two.','Hodinu je spokojený s někým jiným než s vámi dvěma.'],b:['If August is busy, just hold steady. That is the plan too.','Když je srpen plný, jen držte kurz. I to je plán.'],y:['Steady nights make September easier.','Stabilní noci usnadní září.'],r:['nursery','routine']}};
// goal: a = a calm bedtime, b = either parent can do it, cot / room = optional
// what changed after each checkpoint, newest first
const CHG=[['2027-05-02',['Bedtimes went faster than planned, so the potty starts on time and the cot can wait until autumn.','Uspávání šlo rychleji, než je v plánu. Nočník proto začíná včas a postýlka počká do podzimu.']],
['2027-02-28',['Sundays were always the wobbly night. Leo now keeps Sunday and Nina takes Thursday.','Neděle byla vždycky ta neklidná. Neděli má teď Leo a čtvrtek Nina.']]];
const SLEEP=[
['b','Falls asleep with Leo while Nina is at home','Usne s Leem, když je Nina doma'],
['b','Falls asleep with Leo while Nina is out','Usne s Leem, když je Nina pryč'],
['b','Leo settles him when he wakes at night','Leo ho uspí, když se v noci vzbudí'],
['b','Naps at home with Leo, without the pram','Přes den usne doma s Leem bez kočárku'],
['a','Knows the five steps and does the next one','Zná pět kroků a udělá ten další'],
['a','Settles within about half an hour','Usne asi do půl hodiny'],
['a','A whole week of calm evenings','Celý týden klidných večerů'],
['cot','Falls asleep in the cot in your room','Usne v postýlce u vás v ložnici'],
['cot','Spends most of the night in the cot','Většinu noci je v postýlce'],
['room','Falls asleep in his own room','Usne ve vlastním pokoji'],
['room','Spends most of the night in his own room','Většinu noci je ve vlastním pokoji']];
const GOALS={a:['A calm bedtime','Klidné uspávání'],b:['Leo can do it alone','Leo to zvládne sám']};
