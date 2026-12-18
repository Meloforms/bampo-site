const select=document.querySelector('#guide-language');
select.hidden=false;
select.addEventListener('change',()=>location.assign(document.querySelector('.locales a[lang="'+select.value+'"]').href+location.hash));