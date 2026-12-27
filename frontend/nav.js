document.addEventListener('DOMContentLoaded', () => {
  const nav = document.querySelector('nav');

  function addLink(text, href) {
    const link = document.createElement('a');
    link.textContent = text;
    link.href = href;
    nav.append(link);
    return link;
  }

  addLink('Orders', 'farmer-orders.html');
  addLink('My Orders', 'my-orders.html');
  addLink('Logout', 'login.html').onclick = () => localStorage.removeItem('token');
});
