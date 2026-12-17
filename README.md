# Ẹgbẹ́ Àṣẹ Ọmọ Ìmọ́lẹ̀ Méjì — PWA inicial

Este pacote é a primeira fundação visual e navegável do PWA.

## O que já existe
- Tela inicial de acesso.
- Prévia da área administrativa em turquesa e dourado.
- Prévia da área dos filhos em marfim e prata.
- Navegação responsiva entre módulos.
- Manifesto e service worker iniciais para instalação/cache PWA.
- Estrutura visual dos módulos já definidos no planejamento.

## Importante
Esta versão é um **protótipo de interface**, não um sistema de produção.
O formulário de login é demonstrativo: não cria nem valida usuários reais.
Ainda não há banco de dados, armazenamento seguro de documentos, autenticação,
2FA, envio de WhatsApp, notificações push ou controle real de permissões.

## Como visualizar
Sirva esta pasta por um servidor local ou hospedagem HTTPS. Service workers e
instalação PWA exigem contexto seguro (HTTPS; localhost para desenvolvimento).

## Próximas implementações
1. Backend e banco de dados.
2. Autenticação real, recuperação de senha e 2FA para os dois administradores.
3. Perfis, convites, papéis e validação de identidade religiosa.
4. Eventos, comunicados e solicitações.
5. Biblioteca com autorização por grupo.
6. Notificações e instalação PWA testada em Android/iOS.
7. Inserção do brasão oficial fornecido pela administração.
