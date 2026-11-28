# Mini Kraken para Foundry VTT

Integração oficial e aberta da [Mini Kraken](https://erpg.app) com o Foundry VTT v14.

O módulo abre fichas e materiais da Mini Kraken dentro do Foundry, publica rolagens no chat e
permite que mestres importem materiais manualmente. A aplicação, autenticação, dados e regras de
negócio continuam hospedados na Mini Kraken; este repositório contém apenas o adaptador Foundry e
o contrato público de comunicação.

## Instalação

Use o manifesto da versão mais recente:

`https://github.com/Arkanus-app/mini-kraken-foundry/releases/latest/download/module.json`

Ative o módulo no mundo. O atalho `Alt+K` abre a Mini Kraken numa janela, com a interface completa
do ERPG (a mesa virtual fica desativada). O grupo **Mini Kraken** nos controles de cena traz atalhos
para as áreas mais usadas: fichas, documentos, biblioteca, arquivos, mundo, animador e recortador
de tokens. Cada
usuário conecta sua própria conta pelo código exibido na janela incorporada.

## Permissões e privacidade

- Jogadores podem abrir fichas e publicar rolagens. As rolagens, os anexos, as cartas do Mundo, os handouts mostrados e
  as cartas enviadas no chat da campanha aberta na
  janela da Mini Kraken também aparecem no chat, com a privacidade de cada um (pública, mestre,
  oculta ou só para quem rolou).
- Apenas mestres podem importar Journals, Playlists e arquivos.
- Importações nunca são sincronizadas ou removidas automaticamente.
- Journals importados começam privados.
- Tokens e cookies de autenticação não passam pelo bridge.
- O pacote oficial incorpora exclusivamente `https://erpg.app`.

## Formatos

Imagens, PDF e vídeo viram páginas de Journal. Áudio vira `PlaylistSound`. Tokens (imagem ou WebM animado) e GLB são
armazenados como arquivos reutilizáveis pelo FilePicker. O módulo não converte fichas em Actor,
Scene ou Token.

## Desenvolvimento

Requer Node.js 22 ou superior.

```bash
npm ci
npm test
npm run package
```

`npm test` executa lint, typecheck, validação do manifesto, build e testes do contrato. O pacote é
gerado em `release/mini-kraken.zip`.

Para testar um frontend local, gere um build separado com `MINI_KRAKEN_DEV=1`. Essa configuração
não existe no build oficial.

## Contrato do bridge

O pacote raiz exporta o contrato JavaScript/TypeScript usado pelas duas pontas:

```json
{
  "@erpg/foundry-bridge-contract": "https://github.com/Arkanus-app/mini-kraken-foundry/releases/download/v1.0.7/erpg-foundry-bridge-contract-1.0.7.tgz"
}
```

Mudanças incompatíveis no protocolo exigem uma nova versão de `FOUNDRY_BRIDGE_VERSION`.

## Segurança

Consulte [SECURITY.md](SECURITY.md). Não publique vulnerabilidades ou dados de contas em issues.

## Licença

Mozilla Public License 2.0. Consulte [LICENSE](LICENSE).
