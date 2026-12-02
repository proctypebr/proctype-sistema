/* Conexão com o banco de dados (Supabase).
   url = Project URL · key = chave "publishable" (ou "anon public"). As duas ficam em
   Supabase > Project Settings > API. Esta chave PODE ficar no código: quem protege os dados
   são as regras do banco (só os e-mails da tabela "membros" leem e gravam).
   NUNCA coloque aqui a chave "secret" / "service_role".
   Deixe vazio para usar o sistema só neste navegador, como antes. */
window.SUPABASE_CONFIG = {
  url: 'https://uyjqjacqgziqiuqqzfnt.supabase.co',
  key: 'sb_publishable_EySY0Rj3RBm4BTmTDajWvg_OA46yzPz'
};
