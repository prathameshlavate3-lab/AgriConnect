document.addEventListener('DOMContentLoaded', () => {
  const nav = document.querySelector('nav');
  let role = null;

  // The middle part of a JWT holds the role and expiry time
  try {
    const part = localStorage.getItem('token').split('.')[1];
    const data = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')));
    if (data.exp * 1000 > Date.now()) role = data.role;
  } catch {}

  const hide = page => nav.querySelector(`a[href="${page}"]`)?.remove();

  function addLink(text, href) {
    const link = document.createElement('a');
    link.textContent = text;
    link.href = href;
    nav.append(link);
    return link;
  }

  if (role !== 'farmer') hide('add-product.html');
  if (role === 'farmer') addLink('Orders', 'farmer-orders.html');
  if (role === 'buyer') addLink('My Orders', 'my-orders.html');
  if (role) {
    hide('login.html');
    hide('register.html');
    addLink('Logout', 'login.html').onclick = () => localStorage.removeItem('token');
  }
});
