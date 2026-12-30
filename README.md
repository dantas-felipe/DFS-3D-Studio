# DFS 3D Studio

Editor 3D web para importar, visualizar, editar e exportar modelos no formato GLB.

## Recursos implementados

- Importação de modelos GLB.
- Visualização 3D com rotação, zoom e movimentação da câmera.
- Enquadramento automático do modelo.
- Seleção de malhas individuais por toque ou clique.
- Lista de peças do modelo para localizar e selecionar malhas diretamente pelo painel.
- Ferramentas de transformação para mover, rotacionar e escalar a malha selecionada.
- Painel de transformação numérica para definir posição, rotação em graus e escala nos três eixos.
- Redefinição da transformação da peça selecionada.
- Exportação do modelo para GLB.

## Tecnologias

- HTML, CSS e JavaScript.
- Three.js 0.170.
- GLTFLoader e GLTFExporter.
- TransformControls e OrbitControls.

## Gerenciamento de peças\n\n- Renomear a peça selecionada.\n- Duplicar uma peça, mantendo sua geometria e material, com pequeno deslocamento inicial.\n- Excluir somente a peça selecionada, mediante confirmação.\n\n## Próximas etapas

A geração de modelos por imagem e a edição assistida por texto ainda não estão implementadas. Elas serão planejadas após a validação das ferramentas básicas de edição e exportação.

## Princípios

- Priorizar ferramentas gratuitas e abertas.
- Manter o código modular.
- Validar cada etapa antes de avançar.
- Não declarar recursos como funcionais antes de serem testados no navegador.


## Criação de peças geométricas

É possível iniciar uma cena sem importar um modelo e adicionar peças básicas:
- Cubo
- Esfera
- Cilindro
- Cone
- Plano

Informe as dimensões X, Y e Z, adicione a peça e use a lista de peças, os controles de transformação e os campos numéricos para posicioná-la, rotacioná-la e escalá-la. A cena também pode ser exportada diretamente em GLB.


## Materiais e aparência

Na peça selecionada, o painel de materiais permite alterar:
- Cor.
- Rugosidade (superfície mais fosca ou mais lisa).
- Metallicidade (aparência metálica).
- Opacidade (transparência).

Use **Aplicar material** para confirmar. Os materiais são clonados antes da alteração para evitar modificar outras peças que compartilhem o material original. **Redefinir aparência** aplica os valores padrão desta ferramenta à peça selecionada.


## Duplicação espelhada

A peça selecionada pode ser duplicada e espelhada em relação à origem da cena nos eixos X, Y ou Z. O recurso é mais previsível para peças alinhadas aos eixos do cenário; após espelhar, confira a posição e a orientação antes de exportar.


## Agrupamento de peças

- Marque duas ou mais peças na lista para formar um grupo.
- Use **Agrupar peças marcadas** para criar um conjunto.
- Selecione o grupo na seção **Grupos** para mover, rotacionar, escalar, renomear, duplicar ou excluir o conjunto inteiro.
- Use **Desagrupar conjunto selecionado** para devolver as peças à cena sem alterar sua posição, rotação ou escala no mundo.
- As peças continuam sendo malhas individuais dentro do grupo e permanecem incluídas na exportação GLB.


## Hierarquia e visibilidade da cena

- A árvore **Hierarquia da cena** apresenta a estrutura dos objetos e grupos, incluindo as peças que estão dentro de cada grupo.
- Toque no nome de um item para selecioná-lo e editar suas transformações.
- Use a caixa ao lado do item para ocultá-lo ou mostrá-lo na visualização.
- Objetos ocultos não são incluídos na exportação GLB; volte a mostrá-los antes de exportar se quiser mantê-los no arquivo.
- Ocultar um grupo oculta todo o seu conteúdo sem excluir as peças.
