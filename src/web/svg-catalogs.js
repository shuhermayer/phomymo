/** Local SVG catalogs. Loaded only when the gallery is opened. */
const WORDS = {
  apple: 'яблоко фрукт', avocado: 'авокадо', banana: 'банан', carrot: 'морковь овощи',
  potato: 'картофель картошка овощи', tomato: 'помидор томат овощи', onion: 'лук овощи',
  pepper: 'перец овощи', garlic: 'чеснок овощи', eggplant: 'баклажан овощи', pumpkin: 'тыква овощи',
  cucumber: 'огурец овощи', corn: 'кукуруза овощи', broccoli: 'брокколи овощи',
  cherry: 'вишня черешня ягоды', strawberry: 'клубника ягоды', berry: 'ягоды', grape: 'виноград',
  lemon: 'лимон цитрус', orange: 'апельсин цитрус', melon: 'дыня арбуз', pear: 'груша',
  fruit: 'фрукты', vegetable: 'овощи', food: 'еда продукты кухня готовка', meat: 'мясо фарш говядина свинина',
  chicken: 'курица птица', fish: 'рыба', egg: 'яйцо яйца', milk: 'молоко молочный', cheese: 'сыр',
  bread: 'хлеб', baguette: 'багет хлеб', wheat: 'пшеница мука крупа', rice: 'рис крупа', grain: 'крупа зерно',
  salt: 'соль', bottle: 'бутылка', jar: 'банка', oil: 'масло', butter: 'масло сливочное',
  mushroom: 'грибы гриб', nut: 'орех', coffee: 'кофе', tea: 'чай', cup: 'кружка чашка',
  soup: 'суп', bowl: 'миска тарелка каша', salad: 'салат', sausage: 'колбаса сосиски',
  pizza: 'пицца', burger: 'бургер', pasta: 'макароны паста', noodles: 'лапша',
  cake: 'торт кекс выпечка', cookie: 'печенье', candy: 'конфета сладости', ice: 'лёд мороженое',
  chocolate: 'шоколад', chef: 'повар кухня готовка', kitchen: 'кухня готовка посуда',
  cooker: 'плита готовка', microwave: 'микроволновка', fridge: 'холодильник',
  snowflake: 'снежинка заморозка морозилка', scale: 'весы вес масса грамм граммовка',
  weight: 'вес масса грамм граммовка', spoon: 'ложка', fork: 'вилка', knife: 'нож', pan: 'сковорода кастрюля',
  whisk: 'венчик', grill: 'гриль', pot: 'кастрюля', thermometer: 'термометр температура',
  baby: 'малыш ребёнок дети', child: 'ребёнок дети детский', toy: 'игрушки дети',
  teddy: 'мишка игрушка дети', puzzle: 'пазл игрушка дети', ball: 'мяч игрушка спорт дети',
  lego: 'конструктор кубики игрушка дети', blocks: 'кубики конструктор игрушка дети',
  rattle: 'погремушка малыш', stroller: 'коляска малыш', pacifier: 'соска малыш',
  school: 'школа учёба дети', book: 'книга читать учёба дети', pencil: 'карандаш рисование учёба дети',
  ruler: 'линейка школа учёба дети', backpack: 'рюкзак школа дети', alphabet: 'алфавит буквы учёба дети',
  letter: 'буквы алфавит', numeric: 'цифры числа учёба', math: 'математика учёба',
  cat: 'кот кошка котёнок животные дети', dog: 'собака щенок животные дети',
  rabbit: 'заяц кролик животные дети', bunny: 'зайчик кролик животные дети',
  bear: 'медведь мишка животные дети', fox: 'лиса животные дети', wolf: 'волк животные',
  owl: 'сова птица животные дети', bird: 'птица животные дети', duck: 'утка птица животные дети',
  horse: 'лошадь пони животные дети', pony: 'пони лошадь дети', cow: 'корова животные дети',
  pig: 'свинья животные дети', sheep: 'овца животные дети', elephant: 'слон животные дети',
  lion: 'лев животные дети', monkey: 'обезьяна животные дети', giraffe: 'жираф животные дети',
  dinosaur: 'динозавр дети', dinosaurio: 'динозавр дети', dragon: 'дракон сказки дети',
  unicorn: 'единорог сказки дети', princess: 'принцесса сказки дети', knight: 'рыцарь сказки дети',
  butterfly: 'бабочка насекомые дети', ladybug: 'божья коровка насекомые дети',
  bee: 'пчела насекомые дети', frog: 'лягушка животные дети', turtle: 'черепаха животные дети',
  octopus: 'осьминог море животные дети', jellyfish: 'медуза море животные дети',
  shark: 'акула рыба море дети', dolphin: 'дельфин море дети', whale: 'кит море дети',
  alpaca: 'альпака животные дети', camel: 'верблюд животные дети', donkey: 'осёл животные дети',
  car: 'машина автомобиль транспорт дети', truck: 'грузовик транспорт дети', train: 'поезд транспорт дети',
  airplane: 'самолёт транспорт дети', plane: 'самолёт транспорт', rocket: 'ракета космос дети',
  ship: 'корабль транспорт море дети', boat: 'лодка кораблик море дети', bicycle: 'велосипед дети',
  heart: 'сердце любовь', star: 'звезда дети', flower: 'цветок природа дети', tree: 'дерево природа',
  sun: 'солнце природа дети', moon: 'луна месяц природа дети', cloud: 'облако погода дети',
  rain: 'дождь погода', snow: 'снег зима', snowman: 'снеговик зима дети',
  christmas: 'новый год рождество праздник', santa: 'дед мороз праздник дети',
  easter: 'пасха праздник', birthday: 'день рождения праздник дети', gift: 'подарок праздник',
  mandala: 'мандала узор раскраска', paisley: 'узор орнамент раскраска',
  arrow: 'стрелка', line: 'линия разделитель', circle: 'круг', square: 'квадрат',
  triangle: 'треугольник', shape: 'фигура геометрия', scissors: 'ножницы', label: 'этикетка подпись',
  tag: 'бирка этикетка', home: 'дом', clock: 'часы время', calendar: 'календарь дата',
  freezer: 'морозилка заморозка', container: 'контейнер хранение', wash: 'стирка уход',
};

export function searchKeywords(name) {
  const words = name.toLowerCase().split(/[^a-z0-9]+/);
  return words.map(word => WORDS[word] || WORDS[word.replace(/s$/, '')] || '').join(' ');
}

function categoryFor(name, tags = []) {
  const has = pattern => pattern.test(name) || tags.some(tag => pattern.test(tag.toLowerCase()));
  if (has(/baby|child|toy|teddy|rattle|stroller|pacifier|puzzle|blocks/)) return 'Дети и игрушки';
  if (has(/school|book|alphabet|pencil|ruler|numeric|education/)) return 'Школа и учёба';
  if (has(/food|drink|fruit|vegetable|apple|avocado|banana|carrot|potato|tomato|onion|pepper|garlic|eggplant|pumpkin|cucumber|corn|broccoli|cherry|strawberry|grape|lemon|orange|melon|pear|meat|chicken|fish|egg|milk|cheese|bread|baguette|wheat|rice|grain|salt|mushroom|nut|coffee|tea|soup|salad|sausage|pizza|burger|pasta|noodle|cake|cookie|candy|chocolate/)) return 'Продукты и напитки';
  if (has(/kitchen|chef|cooker|microwave|fridge|snowflake|scale|weight|spoon|fork|knife|pan$|pot$|whisk|grill|bottle|jar|container|thermometer/)) return 'Кухня, вес и хранение';
  if (has(/animal|cat$|dog$|rabbit|bunny|bear|fox|wolf|owl|bird|duck|horse|cow|pig$|sheep|elephant|lion|monkey|giraffe|dinosaur|butterfly|ladybug|frog|turtle|octopus/)) return 'Животные';
  if (has(/gaming|dragon|unicorn|princess|knight|wand|castle/)) return 'Сказки и игры';
  if (has(/transport|car$|truck|train|airplane|rocket|ship|boat|bicycle/)) return 'Транспорт и космос';
  if (has(/holiday|christmas|santa|easter|birthday|gift|heart|star$|balloon|confetti/)) return 'Праздники и украшения';
  if (has(/nature|weather|flower|tree|sun$|moon|cloud|rain|snow|leaf|plant/)) return 'Природа и погода';
  if (has(/arrow|shape|vector|line$|circle|square|triangle|border/)) return 'Фигуры, стрелки и линии';
  if (has(/home|wash|iron|hanger|sofa|bed|lamp|clothing/)) return 'Дом и вещи';
  return 'Другие значки';
}

let catalogPromise;
async function jsonFile(path) {
  const response = await fetch(new URL(path, import.meta.url));
  if (!response.ok) throw new Error(`Catalog ${path}: ${response.status}`);
  return response.json();
}

export function loadSvgCatalogs() {
  if (!catalogPromise) {
    catalogPromise = Promise.all([
      jsonFile('./assets/catalogs/tabler.json'), jsonFile('./assets/catalogs/mdi.json'),
      jsonFile('./assets/catalogs/coloring.json'),
    ]).then(([tabler, mdi, coloring]) => {
      const items = [];
      for (const data of [tabler, mdi]) {
        const categories = new Map();
        for (const [category, names] of Object.entries(data.categories || {})) {
          for (const name of names) categories.set(name, [...(categories.get(name) || []), category]);
        }
        for (const [name, entry] of Object.entries(data.icons)) {
          if (entry.hidden) continue;
          const tags = categories.get(name) || [];
          items.push({
            id: `${data.prefix}:${name}`, name: name.replaceAll('-', ' '),
            category: categoryFor(name, tags), keywords: `${searchKeywords(name)} ${tags.join(' ')}`,
            source: data.prefix, license: data.info.license.spdx,
            author: data.info.author.name, sourceUrl: data.info.author.url,
            body: entry.body, width: entry.width || data.width || 24, height: entry.height || data.height || 24,
          });
        }
      }
      for (const entry of coloring) {
        const categoryNames = {
          animals: 'Животные', birds: 'Птицы', bird: 'Птицы', insects: 'Насекомые',
          fruits: 'Фрукты', vegetables: 'Овощи', flowers: 'Цветы', trees: 'Деревья',
          letters: 'Буквы', shapes: 'Фигуры', 'magic-animals': 'Сказочные животные',
          mandala: 'Мандалы', princess: 'Принцессы', knight: 'Рыцари',
          christmas: 'Новый год', easter: 'Пасха', spring: 'Весна', summer: 'Лето', snow: 'Зима',
          sea: 'Море', underwater: 'Подводный мир', ships: 'Корабли',
          artworks: 'Картины', artwork: 'Картины', landscape: 'Пейзажи',
          mosaic: 'Мозаика', paisley: 'Узоры', zentangle: 'Узоры', celtic: 'Орнаменты',
        };
        const displayCategories = [...new Set(entry.categories
          .filter(tag => !/^(?:csk|acb|vpos-|brush-size-|sizing-)/.test(tag))
          .map(tag => categoryNames[tag] || tag))];
        items.push({
          ...entry, category: 'Раскраски',
          categories: displayCategories.length ? displayCategories : [categoryFor(entry.id)],
          keywords: `дети раскраска ${searchKeywords(entry.id)} ${entry.categories.join(' ')}`,
          source: 'coloring', license: 'CC-BY-SA-4.0',
          sourceUrl: entry.source || 'https://github.com/pavelkukov/coloring-pages',
        });
      }
      return items;
    }).catch(error => { catalogPromise = null; throw error; });
  }
  return catalogPromise;
}

const escapeXml = value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[ch]);
export function catalogSvg(item, color = 'black') {
  const ink = color === 'white' ? 'white' : 'black';
  const width = item.width || 24, height = item.height || 24;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width * 10}" height="${height * 10}" viewBox="0 0 ${width} ${height}" color="${ink}"><metadata>${escapeXml(`${item.name}; ${item.author}; ${item.license}; ${item.sourceUrl}`)}</metadata>${item.body.replaceAll('currentColor', ink)}</svg>`;
}

export async function svgForItem(item, color, originalSvg) {
  if (item.file) {
    const response = await fetch(new URL(item.file, import.meta.url));
    if (!response.ok) throw new Error(`SVG ${item.file}: ${response.status}`);
    return response.text();
  }
  return item.body ? catalogSvg(item, color) : originalSvg(item, color);
}
