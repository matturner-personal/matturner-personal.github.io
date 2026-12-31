/**
 * Kitchen Shelf: the made-up recipe site this demo reads from. The recipes are real enough to cook, and ours.
 * Each has its own page in recipes/ (written by tools/pages.mjs) and a photo in img/, free to use from Unsplash.
 */
const R = (slug, title, minutes, servings, rating, diets, ingredients, steps) => ({ slug, title, minutes, servings, rating, diets, ingredients, steps });

export const KITCHEN = [
  R('chicken-fajitas', 'Smoky chicken fajitas', 30, 4, [4.7, 214], [], ['600g chicken breast fillets', '2 mixed peppers, sliced', '1 red onion, sliced', '1 sachet fajita seasoning', '1 lime', '8 tortilla wraps', '150ml soured cream', '1 avocado'],
    ['Slice the chicken and toss it with the seasoning and half the lime.', 'Fry in a very hot pan for 6 minutes, then add the peppers and onion for 5 more.', 'Check the chicken is cooked through. Serve from the pan with warm wraps, soured cream and avocado.']),
  R('tomato-lentil-soup', 'Red lentil and tomato soup', 35, 4, [4.6, 131], ['vegan', 'gluten-free'], ['200g red lentils', '1 tin chopped tomatoes (400g)', '1 onion, chopped', '2 carrots, chopped', '2 cloves garlic', '1 vegetable stock cube', '1 tsp ground cumin'],
    ['Soften the onion and carrots in a little oil for 8 minutes.', 'Add the garlic and cumin, then the lentils, tomatoes, stock cube and a litre of water.', 'Simmer for 20 minutes and blend as smooth as you like.']),
  R('salmon-green-rice', 'Salmon with green rice', 25, 2, [4.8, 96], ['pescatarian'], ['2 salmon fillets', '150g basmati rice', '1 head broccoli', '100g frozen peas', '2 spring onions', '1 lemon', '2 tbsp soy sauce'],
    ['Cook the rice, adding the peas and small broccoli florets for the last 4 minutes.', 'Fry the salmon skin side down for 6 minutes, then turn for 2.', 'Stir lemon and spring onion through the rice and spoon the soy over the fish.']),
  R('spaghetti-bolognese', 'Slow Sunday bolognese', 75, 6, [4.9, 388], [], ['750g beef mince', '1 onion', '2 carrots', '2 sticks celery', '3 cloves garlic', '2 tins chopped tomatoes (400g)', '2 tbsp tomato purée', '500g spaghetti', '50g parmesan'],
    ['Brown the mince well in two batches.', 'Soften the chopped vegetables in the same pan, then add garlic, purée, tomatoes and the mince.', 'Leave it barely bubbling for an hour. Toss with the spaghetti and a ladle of its water.']),
  R('chickpea-coconut-curry', 'Chickpea and coconut curry', 25, 4, [4.5, 172], ['vegan', 'gluten-free'], ['2 tins chickpeas (400g)', '1 tin coconut milk (400ml)', '1 onion', '3 cloves garlic', '20g ginger', '3 tbsp curry paste', '200g spinach', '300g basmati rice'],
    ['Fry the onion until golden, then the garlic, ginger and curry paste for a minute.', 'Add the coconut milk and chickpeas and simmer for 12 minutes.', 'Stir in the spinach until it wilts. Serve with rice.']),
  R('overnight-oats', 'Blueberry overnight oats', 5, 2, [4.4, 87], ['vegetarian'], ['100g porridge oats', '240ml semi-skimmed milk', '100g natural yoghurt', '20g chia seeds', '1 tbsp honey', '80g blueberries'],
    ['Stir everything but the blueberries together in a jar.', 'Leave in the fridge overnight.', 'Loosen with a splash of milk and top with the berries.']),
  R('mushroom-risotto', 'Oven mushroom risotto', 40, 4, [4.6, 143], ['vegetarian', 'gluten-free'], ['300g risotto rice', '400g chestnut mushrooms', '1 onion', '2 cloves garlic', '1 vegetable stock cube', '40g butter', '50g parmesan', '15g thyme'],
    ['Fry the mushrooms hard until brown and set half aside.', 'Add onion, garlic and rice, then a litre of hot stock. Cover and bake at 180°C for 20 minutes.', 'Beat in the butter and cheese and top with the rest of the mushrooms.']),
  R('fish-pie', 'Weeknight fish pie', 50, 4, [4.7, 205], ['pescatarian'], ['400g fish pie mix', '1kg potatoes', '60g butter', '40g plain flour', '500ml semi-skimmed milk', '150g frozen peas', '15g parsley', '80g mature cheddar'],
    ['Boil and mash the potatoes with a third of the butter.', 'Make a white sauce with the rest of the butter, the flour and milk, then stir in the raw fish, peas and parsley.', 'Top with mash and cheddar and bake at 200°C for 30 minutes, until piping hot in the middle.']),
  R('halloumi-traybake', 'Halloumi and courgette traybake', 35, 3, [4.5, 118], ['vegetarian', 'gluten-free'], ['225g halloumi', '2 courgettes', '1 red onion', '250g cherry tomatoes', '1 tin chickpeas (400g)', '1 tsp smoked paprika', '1 lemon'],
    ['Toss the vegetables and chickpeas with oil and paprika and roast at 210°C for 15 minutes.', 'Lay slices of halloumi on top and roast for 12 more.', 'Finish with lemon.']),
  R('homemade-pizza', 'Friday pizza', 30, 2, [4.8, 260], ['vegetarian'], ['2 pizza bases', '200ml passata', '2 balls mozzarella (125g)', '15g basil', '100g cherry tomatoes', '1 tsp dried oregano'],
    ['Heat the oven as hot as it goes, with a tray inside.', 'Spread the passata thinly and add torn mozzarella, tomatoes and oregano.', 'Slide onto the hot tray for 8 to 10 minutes. Basil last.']),
  R('sausage-bean-stew', 'Sausage and white bean stew', 45, 4, [4.6, 97], [], ['8 pork sausages', '2 tins cannellini beans (400g)', '1 tin chopped tomatoes (400g)', '1 onion', '2 carrots', '2 cloves garlic', '1 tsp smoked paprika', '100g kale'],
    ['Brown the sausages all over and lift them out.', 'Soften the vegetables, add paprika, tomatoes and beans, then put the sausages back.', 'Simmer for 25 minutes and stir in the kale for the last 5.']),
  R('stir-fry-noodles', 'Ten-minute prawn noodles', 10, 2, [4.4, 151], ['pescatarian', 'dairy-free'], ['150g king prawns', '150g egg noodles', '1 pack stir fry vegetables (320g)', '2 tbsp soy sauce', '1 lime', '2 cloves garlic', '1 red chilli'],
    ['Cook the noodles and rinse them.', 'Stir-fry the vegetables, garlic and chilli for 3 minutes, then the prawns for 2, until pink all through.', 'Add noodles, soy and lime and toss.']),
  R('roast-chicken', 'One-tin roast chicken', 90, 4, [4.9, 312], ['gluten-free', 'dairy-free'], ['1 whole chicken (1.5kg)', '1kg potatoes', '4 carrots', '1 lemon', '1 bulb garlic', '15g rosemary'],
    ['Cut the vegetables into chunks and put the chicken on top with half a lemon inside.', 'Roast at 200°C for about 80 minutes, turning the vegetables once.', 'The juices should run clear. Rest for 15 minutes.']),
  R('veggie-chilli', 'Big batch veggie chilli', 45, 8, [4.7, 189], ['vegan', 'gluten-free'], ['2 tins kidney beans (400g)', '1 tin black beans (400g)', '2 tins chopped tomatoes (400g)', '2 onions', '3 peppers', '4 cloves garlic', '2 tsp ground cumin', '2 tsp smoked paprika', '30g dark chocolate'],
    ['Fry the onions and peppers for 10 minutes, then the garlic and spices for one.', 'Add beans and tomatoes and simmer for 30 minutes.', 'Melt in the chocolate. Freezes well.']),
  R('pesto-gnocchi', 'Pesto gnocchi with greens', 15, 3, [4.3, 74], ['vegetarian'], ['500g gnocchi', '4 tbsp pesto', '200g spinach', '150g frozen peas', '30g parmesan', '1 lemon'],
    ['Boil the gnocchi and peas until the gnocchi float.', 'Wilt the spinach in the same pan with the pesto and a splash of the water.', 'Toss, then add lemon and cheese.']),
  R('pancakes', 'Saturday pancakes', 20, 4, [4.8, 341], ['vegetarian'], ['200g plain flour', '3 eggs', '400ml semi-skimmed milk', '25g butter', '2 bananas', '100g blueberries', '4 tbsp honey'],
    ['Whisk flour, eggs and milk and leave for 10 minutes.', 'Fry thinly in a little butter, a minute each side.', 'Fill with fruit and honey. The first one is always the cook’s.']),
];

/** Who took each photo, its page on Unsplash, and what it shows. */
export const PHOTOS = {
  'chicken-fajitas': ['Hybrid Storytellers', 'R8XWXFgz9fQ', 'Fried chicken, peppers and onions with soured cream'],
  'tomato-lentil-soup': ['Max Griss', 'xVgE_mCA8fk', 'A bowl of smooth orange soup with coriander'],
  'salmon-green-rice': ['Camara Negra', 'RZV1-tNbHy4', 'Fried salmon with broccoli and rice on a black plate'],
  'spaghetti-bolognese': ['Homescreenify', 'sA3wymYqyaI', 'Spaghetti bolognese with parmesan and basil'],
  'chickpea-coconut-curry': ['Tricia Timney', 'EDZSZ7U-r_U', 'Golden curry with chickpeas and a mound of rice'],
  'overnight-oats': ['Serghey Savchuk', 's034wmcArss', 'A glass jar topped with blueberries'],
  'mushroom-risotto': ['Zoshua Colah', 'noaP9Z9Ta2Y', 'Mushroom risotto with crisp garlic and rocket'],
  'fish-pie': ['The Fry Family Food Co.', 'LHr6EN-B8NQ', 'A pie with a browned mash top'],
  'halloumi-traybake': ['Sheri Silver', 'm3dnHi0ueh0', 'Slices of golden halloumi over greens'],
  'homemade-pizza': ['Louis Hansel', 'cC0_UO1Obg4', 'Pizza with tomato, mozzarella and basil'],
  'sausage-bean-stew': ['David de Andrés Martín', '9iJPST6E1-M', 'White beans and sausage in a rich sauce'],
  'stir-fry-noodles': ['Alexandra Dobrin', '0HHs0Etbq24', 'Noodles with prawns and red pepper'],
  'roast-chicken': ['Karyna Panchenko', 'FKPEUj2jZCQ', 'A whole roast chicken with potatoes'],
  'veggie-chilli': ['Stephanie Monfette', 'SlqbDPH6Bic', 'Bean chilli with soured cream and spring onions'],
  'pesto-gnocchi': ['Andreas Conrad', 'fXslNPO3FTQ', 'Gnocchi with green vegetables and pea shoots'],
  pancakes: ['Estúdio Bloom', 'N9PBvp2xAlk', 'A stack of pancakes with banana and blueberries'],
};
export const creditOf = (slug) => ({ source: `${PHOTOS[slug][0]} on Unsplash`, page: `https://unsplash.com/photos/${PHOTOS[slug][1]}` });

const here = (path) => new URL(`../../${path}`, import.meta.url).href;
export const pageOf = (slug) => here(`recipes/${slug}.html`);
export const imageOf = (slug) => here(`img/${slug}.webp`);

/** A recipe in the shape the app's own server would send. */
export const asResult = (r) => ({
  url: pageOf(r.slug), title: r.title, image: imageOf(r.slug), imageSource: creditOf(r.slug).source, imagePage: creditOf(r.slug).page, site: 'Kitchen Shelf', source: 'Kitchen Shelf', provider: 'kitchen',
  minutes: r.minutes, servings: r.servings, yieldText: `Serves ${r.servings}`, ingredients: r.ingredients, steps: r.steps, diets: r.diets, rating: { value: r.rating[0], count: r.rating[1] },
  checkedAt: new Date().toISOString(),
});
