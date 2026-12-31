// title | language | area | when | [en, cs] what to do
const SONGS=[
['Skákal pes','cs','move',['Jump on every beat, then sit down with a bump.','Skákejte do rytmu a na konci si sedněte na zem.']],
['Paci, paci, pacičky','cs','feel',['Clap hands together, face to face. Let him start and stop it.','Tleskejte tváří v tvář. Začátek i konec určuje on.']],
['Kolo, kolo mlýnský','cs','move',['Hold hands in a circle, turn and fall down on purpose.','Chyťte se do kola, točte se a schválně spadněte.']],
['Pec nám spadla','cs','think',['Build a cushion oven, knock it down, repair it by the last verse.','Postavte pec z polštářů, shoďte ji a do poslední sloky opravte.']],
['Prší, prší, jen se leje','cs','talk',['Make rain with your fingertips, first soft, then loud.','Dělejte déšť bříšky prstů, nejdřív potichu, pak nahlas.']],
['Vařila myšička kašičku','cs','do',['Stir on his palm, then share out one finger at a time.','Míchejte mu v dlani a pak rozdělujte po prstech.']],
['Kočka leze dírou','cs','move',['Crawl through a tunnel of legs or under a table.','Prolézejte tunelem z nohou nebo pod stolem.']],
['Zlatá brána','cs','feel',['Two people make a gate, he runs through and gets caught in a hug.','Dva udělají bránu, on proběhne a chytíte ho do objetí.']],
['Já mám koně','cs','move',['Ride on your knees: walk, trot, gallop, whoa.','Jeďte na kolenou: krok, klus, cval a prrr.']],
['Šel zahradník do zahrady','cs','do',['Mime digging, planting and picking.','Předvádějte rytí, sázení a trhání.']],
['Travička zelená','cs','rest',['Lie on the grass or a green blanket and hum it slowly.','Lehněte si na trávu nebo zelenou deku a pomalu broukejte.']],
['Halí, belí','cs','rest',['A slow lullaby. If you like it, make it the bedtime one and keep it for sleep.','Pomalá ukolébavka. Když se vám líbí, vyhraďte ji jen na uspávání.']],
['Spi, děťátko, spi','cs','rest',['Lower and slower each time round. Finish on a hum.','Pokaždé tišeji a pomaleji. Skončete jen broukáním.']],
['Ovčáci, čtveráci','cs','talk',['Leave out the last word of each line and wait for him.','Vynechte poslední slovo řádku a počkejte na něj.']],
['The Wheels on the Bus','en','talk',['Let him invent who is on the bus today and what they do.','Ať vymyslí, kdo dnes jede a co dělá.']],
['Row, Row, Row Your Boat','en','move',['Sit facing each other, hold hands and rock. Add a small storm.','Sedněte si proti sobě, chyťte se za ruce a houpejte se. Přidejte malou bouřku.']],
['Old MacDonald Had a Farm','en','talk',['He chooses the animal. Sing the sound in Czech one time, English the next.','Zvíře vybírá on. Zvuk jednou česky, jednou anglicky.']],
['If You\'re Happy and You Know It','en','feel',['Add sad, cross and sleepy verses with matching actions.','Přidejte smutnou, naštvanou a ospalou sloku s pohyby.']],
['Heads, Shoulders, Knees and Toes','en','move',['Start very slowly. Then try it fast, then silently.','Začněte hodně pomalu. Pak rychle a pak úplně potichu.']],
['Itsy Bitsy Spider','en','do',['Finger climbing up his arm. Rain washes the spider to his tummy.','Prsty lezou po jeho ruce. Déšť spláchne pavouka až na bříško.']],
['Five Little Ducks','en','think',['Hide five socks or toys one by one, then bring them all home.','Schovávejte pět ponožek nebo hraček po jedné a pak je všechny přiveďte domů.']],
['Hokey Cokey','en','move',['Put in only the body parts he can name.','Dávejte dovnitř jen části těla, které umí říct.']],
['Ring a Ring o\' Roses','en','feel',['The falling down together is the best part. Help each other up.','Nejlepší je spadnout společně. Pak si pomozte vstát.']],
['Sleeping Bunnies','en','feel',['Lie very still, wait for it, then hop. Great practice at waiting.','Ležte úplně tiše, počkejte a pak hopsejte. Skvělý trénink čekání.']],
['Pat-a-Cake','en','do',['Roll it, pat it, mark it with a T.','Vyválejte, poplácejte a označte písmenem T.']],
['Twinkle, Twinkle, Little Star','en','rest',['Open and close his fingers like stars. Good for the end of the day.','Otvírejte a zavírejte mu prsty jako hvězdy. Hodí se na konec dne.']]];
// title | author | language | area | what to do
const BOOKS=[
['Krtek, leporela','Zdeněk Miler','cs','talk',['Few words on the page, so there is room for his. Ask what the mole is doing.','Málo textu, hodně místa pro něj. Ptejte se, co krtek dělá.']],
['Jak krtek ke kalhotkám přišel','Eduard Petiška, Zdeněk Miler','cs','think',['Longer, so read it in parts. What did we need first?','Delší, čtěte po částech. Co jsme potřebovali nejdřív?']],
['Hrajeme si celý den','František Hrubín, Helena Zmatlíková','cs','talk',['Rhymes for the whole day. Say one at the moment it fits.','Říkanky na celý den. Říkejte je, když se zrovna hodí.']],
['Říkadla','Josef Lada','cs','talk',['Knock out the rhythm on the table while you read.','Při čtení vyťukávejte rytmus do stolu.']],
['Polámal se mraveneček','Josef Kožíšek','cs','feel',['A poorly ant and friends who care. Look after a toy afterwards.','Nemocný mraveneček a starostliví kamarádi. Pak se postarejte o hračku.']],
['Kuřátko a obilí','František Hrubín','cs','rest',['A little one gets lost and finds help. Cuddle at the end.','Malý se ztratí a najde pomoc. Na konci se obejměte.']],
['Kde zvířátka bydlí','Jarmila Urbánková','cs','think',['Then find homes for his own toys.','Pak najděte domečky pro jeho hračky.']],
['O veliké řepě','lidová pohádka','cs','move',['Act it out. Everyone holds on and pulls. Any version will do.','Zahrajte ji. Všichni se chytí a táhnou. Stačí jakákoli verze.']],
['K čemu je nočník?','Katie Daynes','cs','do',['Lift the flaps from April. It also exists in English, so both of you can read the same book.','Od dubna otvírejte okénka. Vyšla i anglicky, takže stejnou knížku můžete číst oba.']],
['Povídání o pejskovi a kočičce','Josef Čapek','cs','talk',['For later in the year. Tell one short scene in your own words first.','Na druhou půlku roku. Nejdřív převyprávějte jednu scénu vlastními slovy.']],
['Dear Zoo','Rod Campbell','en','talk',['Pause before each flap and let him guess.','Před každým okénkem počkejte a nechte ho hádat.']],
['Where\'s Spot?','Eric Hill','en','think',['Then hide a toy dog in the same places.','Pak schovejte pejska na stejná místa.']],
['We\'re Going on a Bear Hunt','Michael Rosen, Helen Oxenbury','en','move',['Act out grass, river, mud and the run home.','Zahrajte trávu, řeku, bláto a útěk domů.']],
['Brown Bear, Brown Bear, What Do You See?','Bill Martin Jr, Eric Carle','en','talk',['He will soon read it to you. Say the colours in Czech too.','Brzy ji bude číst on vám. Řekněte barvy i česky.']],
['From Head to Toe','Eric Carle','en','move',['Copy every animal on the page.','Napodobte každé zvíře.']],
['Owl Babies','Martin Waddell, Patrick Benson','en','feel',['Mommy goes and comes back. Good before nursery or any new bed.','Maminka odletí a vrátí se. Hodí se před školkou nebo novou postelí.']],
['Don\'t Make Me Cross','Smriti Prasadam-Halls, Angie Rozelaar','en','feel',['Pull the cross face together, then the after face.','Udělejte spolu naštvaný obličej a pak ten potom.']],
['Where\'s Lenny?','Ken Wilson-Max','en','feel',['Daddy and son play hide and seek. Then play it.','Táta a syn hrají schovávanou. Pak si ji zahrajte.']],
['I Want My Potty!','Tony Ross','en','do',['A funny one for April and May.','Legrační knížka na duben a květen.']],
['Goodnight Moon','Margaret Wise Brown, Clement Hurd','en','rest',['Then say goodnight to things in your bedroom.','Pak dejte dobrou noc věcem ve vaší ložnici.']],
['Goat Goes to Nursery','Julia Donaldson, Nick Sharratt','en','feel',['Read it in August. Ask what Milo would do there.','Čtěte v srpnu. Zeptejte se, co by tam dělal Milo.']],
['The Tiger Who Came to Tea','Judith Kerr','en','think',['Set a tea table for a tiger. What does he want next?','Prostřete tygrovi k čaji. Co bude chtít teď?']]];
// name | area | tag key | link | [en, cs]
const OUT=[
[['A Saturday language school','Sobotní jazyková škola'],'talk','cz','',['Many cities have one for families who speak two languages at home. Songs, dancing and other children who do the same. Ask from what age.','V mnoha městech je škola pro rodiny, které doma mluví dvěma jazyky. Písničky, tanec a další děti, které to mají stejně. Zeptejte se, od kolika let.']],
[['A city farm','Městská farma'],'feel','free','',['Goats, pigs and rabbits. Practise gentle hands, then wash them.','Kozy, prasátka a králíci. Trénink jemných rukou a pak je umýt.']],
[['The nearest woods','Nejbližší les'],'move','free','',['Sticks, hills, logs and puddles. A whole Sunday for nothing.','Klacky, kopečky, klády a louže. Celá neděle zadarmo.']],
[['A stream with stones','Potok s kamínky'],'think','free','',['Throw, splash, listen. Bring spare socks and stay within reach.','Házet, cákat, poslouchat. Vezměte náhradní ponožky a buďte na dosah.']],
[['Young V&A','Young V&A'],'do','free','https://www.vam.ac.uk/young',['A free museum in London made for children, with lots to touch.','Muzeum v Londýně zdarma, dělané pro děti, spousta věcí na sáhnutí.']],
[['Natural History Museum','Natural History Museum'],'talk','free','https://www.nhm.ac.uk',['London. One dinosaur, one whale, one snack. Go early.','Londýn. Jeden dinosaurus, jedna velryba, jedna svačina. Jděte brzy ráno.']],
[['A children\'s theatre','Dětské divadlo'],'feel','paid','',['Check the age guide for each show and sit near the aisle.','U každého představení zkontrolujte věk a sedněte si na kraj.']],
[['Your library','Vaše knihovna'],'talk','free','',['Rhyme time, new books every week and children his age. Ask about Czech books too.','Říkanky, každý týden nové knížky a děti jeho věku. Zeptejte se i na české.']],
[['Swimming pool','Bazén'],'move','paid','',['Splash, kick, blow bubbles. Stay within arm\'s reach, floats or not.','Cákat, kopat, dělat bubliny. Vždy na dosah ruky, i s rukávky.']],
[['Top deck of a bus','Horní patro autobusu'],'think','part','',['Front seats, any route, twenty minutes and back. Hold on for the stairs.','Přední sedadla, jakákoli linka, dvacet minut tam a zpátky. Na schodech se držte.']]];
const SKILLS={words:['words','slova'],listen:['listening','poslouchání'],memory:['memory','paměť'],aim:['aiming','míření'],strong:['strength','síla'],balance:['balance','rovnováha'],fine:['little hands','šikovné ruce'],feel:['naming feelings','pojmenování pocitů'],turns:['taking turns','střídání'],care:['kindness','laskavost'],brave:['confidence','odvaha'],wait:['waiting','čekání'],space:['shapes and space','tvary a prostor'],sort:['sorting','třídění'],count:['counting','počítání'],pretend:['pretending','fantazie'],solve:['problem solving','řešení problémů'],self:['independence','samostatnost'],calm:['calming down','zklidnění'],body:['healthy habits','zdravé návyky'],rhythm:['rhythm','rytmus'],story:['stories','příběhy']};
const SIT={wait:['Waiting somewhere','Někde čekáme'],rain:['Stuck indoors','Jsme doma'],wild:['Full of beans','Plný energie'],calm:['Winding down','Zklidnění'],cook:['While you cook','Když vaříte'],park:['Out and about','Jsme venku'],trip:['On the move','Na cestě'],bath:['Bath time','Ve vaně'],sick:['Poorly on the sofa','Nemocný na gauči'],call:['On a video call','Při videohovoru']};
const PROPS={none:['nothing at all','vůbec nic'],ball:['a ball','míč'],water:['water','vodu'],box:['cushions or boxes','polštáře a krabice'],craft:['paper, paint or dough','papír, barvy, modelínu'],nature:['nature finds','přírodniny'],kitchen:['kitchen things','věci z kuchyně'],toys:['his toys','hračky'],book:['a book','knížku'],music:['a song','písničku']};
const TIPS=[
[['Fewer toys out','Méně hraček venku'],['Put most toys away and swap them weekly. In a small study, toddlers played longer and more inventively with 4 toys than with 16.','Většinu hraček schovejte a jednou týdně je vyměňte. V malé studii si batolata se 4 hračkami hrála déle a nápaditěji než s 16.'],'fewtoys'],
[['Follow his lead','Jděte za ním'],['Join what he already does before you suggest something new.','Než něco navrhnete, přidejte se k tomu, co už dělá.'],'praise'],
[['Again, again','Ještě, ještě'],['Repeating is how he learns. A game played ten times is not a boring game.','Opakováním se učí. Hra hraná podesáté není nudná.'],'motor'],
[['Stop while it is fun','Přestaňte v nejlepším'],['Five happy minutes beat twenty tired ones.','Pět veselých minut je víc než dvacet unavených.'],''],
[['Three safety rules','Tři bezpečnostní pravidla'],['Nothing smaller than a 50p coin, no balloons, water beads or loose batteries, and never leave him alone near water.','Nic menšího než mince 50p, žádné balonky, vodní perly ani volné baterie, a u vody ho nikdy nenechte samotného.'],'toysafe']];
