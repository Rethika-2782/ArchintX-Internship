function createMenuItem(item) {
  const article = document.createElement('article');
  article.className = 'menu-item';
  const top = document.createElement('div');
  top.className = 'item-top';
  const name = document.createElement('h3');
  name.className = 'item-name';
  name.textContent = item.name;
  const price = document.createElement('span');
  price.className = 'item-price';
  price.textContent = `₹${Number(item.price).toLocaleString('en-IN')}`;
  const desc = document.createElement('p');
  desc.className = 'item-desc';
  desc.textContent = item.desc;
  top.append(name, price);
  article.append(top, desc);
  return article;
}

function renderMenu(data) {
  document.title = `${data.restaurant_name} | Menu`;
  document.getElementById('brand-name').textContent = data.restaurant_name;
  document.getElementById('footer-brand').textContent = data.restaurant_name;
  document.getElementById('restaurant-name').textContent = data.restaurant_name;
  document.getElementById('tagline').textContent = data.tagline;
  document.getElementById('hours').textContent = data.hours;
  document.getElementById('address').textContent = data.address;
  const grid = document.getElementById('menu-grid');
  grid.replaceChildren();
  data.categories.forEach((category, index) => {
    const card = document.createElement('section');
    card.className = 'category-card';
    const content = document.createElement('div');
    content.className = 'category-content';
    const heading = document.createElement('h2');
    heading.className = 'category-title';
    heading.textContent = category.name;
    content.append(heading);
    category.items.forEach(item => content.append(createMenuItem(item)));
    card.append(content);
    grid.append(card);
  });
}

fetch('./content.json')
  .then(response => {
    if (!response.ok) throw new Error('Could not load content.json');
    return response.json();
  })
  .then(renderMenu)
  .catch(error => {
    document.getElementById('menu-grid').textContent = error.message;
    console.error(error);
  });
