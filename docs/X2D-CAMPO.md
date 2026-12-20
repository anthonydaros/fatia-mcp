# Impressão na Bambu Lab X2D

## Rotina para preparar uma mesa

1. Confirme impressora, bico, placa, filamento, acabamento esperado, dimensões e quantidade. Em um 3MF de terceiros, use `preflight_check` para examinar as mesas, os modificadores, a orientação, os suportes e o brim antes de alterar o perfil. Preserve as escolhas de montagem e as posições que o projeto depende de manter.
2. Consulte `consult_knowledge` pelo material e pelo sintoma ou objetivo. Com histórico habilitado, consulte também `find_print_history` com produto, bico e região da peça. Quando comparar ajustes, mantenha a geometria e os demais parâmetros constantes e registre tempo, massa e regiões que exigem revisão.
3. Valide o arquivo fatiado com `preflight_check` e `checks.gcode: true` por mesa. Confira na prévia primeira camada, peças e quantidades, apoio dos balanços, costura, qualidade da face visível e atribuição de filamento aos bicos. No diálogo da X2D, valide o slot físico do AMS para o bico escolhido.
4. Salve a versão final com nome e título interno começando por `Fatiado`. Em trabalhos locais, use a pasta da categoria e da peça em `~/Desktop/3D Files` se essa for a preferência do usuário. Guarde fontes e comparações separadamente.
5. Inicie a impressão no Bambu Studio. Registre separadamente estimativa, início e resultado físico. Use `record_print_attempt` para o fatiamento e `record_print_feedback` para o resultado físico quando disponíveis. Promova um ajuste a perfil reutilizável só depois de uma amostra física adequada e aprovação explícita do escopo.

## Primeira camada de PLA

Padrão local para X2D com bico principal de 0,4 mm, PEI texturizada limpa e PLA compatível em todas as cores. Primeira camada de 0,20 mm, largura de 0,50 mm nos contornos e no preenchimento, 12 mm/s nos contornos, 16 mm/s no preenchimento, aceleração de 200 mm/s² e multiplicador inicial de fluxo 1,02. Mesa a 60 °C na primeira camada se o material permitir. Ventilação de peça, auxiliar e opcional a 0% nas duas primeiras camadas em cada cor, inclusive nas trocas. Preserve temperaturas do bico, fluxo base por filamento, compensação de pé de elefante e ajustes explícitos. Confira o G-code e os detalhes finos na prévia. No Mustang V2, vermelho, preto, cinza e Marble Oreo chegaram à camada 2 sem descolamento visível nas verificações por câmera. Houve um fio fino na frente e pequenas irregularidades no cinza. A limpeza e os ajustes foram feitos juntos. Na avaliação final do P-51D, uma ponta de asa se soltou parcialmente da mesa, mas a impressão foi concluída com bons encaixes e pedestal. A camada em que ocorreu o descolamento é desconhecida. Confira as pontas das asas também nas camadas seguintes.

No processo, configure `initial_layer_print_height` em 0,20, `initial_layer_line_width` e `initial_layer_infill_line_width` em 0,50, `initial_layer_speed` em 12, `initial_layer_infill_speed` em 16, `initial_layer_acceleration` em 200 e `initial_layer_flow_ratio` em 1,02. Esse último multiplica o fluxo base apenas na primeira camada.

Nos perfis de filamento, confira `textured_plate_temp_initial_layer` em 60, `close_fan_the_first_x_layers`, `close_additional_fan_first_x_layers` e `close_optional_fan_first_x_layers` em 2. Use 0 em `first_x_layer_part_fan_speed`, `first_x_layer_fan_speed` e `first_x_layer_optional_fan_speed`. Verifique as retomadas após cada troca no G-code. Mantenha a ventilação normal depois desse período. Teste uma amostra ao mudar de material ou placa.

## PLA Lite cinza e Dry Box AMS 2 Pro

X2D com bico principal de 0,4 mm, PEI texturizada, Bambu PLA Lite cinza no A1. No [perfil da Dry Box](https://makerworld.com/en/models/1902035#profileId-2038618) foram verificados no 3MF final 14 mm³/s de vazão máxima no filamento ativo, 220 °C de bico, 55 °C de mesa, 0,20 mm de camada, 2 paredes, 15% de preenchimento e suporte desligado. O fatiamento manteve 11 peças na mesa, totalizou 492 camadas e estimou 8h24min49s e 127,79 g. A versão de 10h50 estava atribuída ao auxiliar, enquanto o A1 alimentava o principal. A X2D recebeu a versão de 8h25 e iniciou o preparo. A conclusão e a qualidade física da Dry Box ficaram sem confirmação nesta sessão.

## PLA Velvet marrom e estrela de Natal

Estrela de 200 mm com duas faces e um único conjunto de cinco pinos. O arquivo final X2D de 0,4 mm registra Voolt3D PLA Velvet Marrom, 12 mm³/s, bico 220 °C, PEI texturizada a 55 °C, 2 paredes, 8% de preenchimento, parede externa a 60 mm/s no perfil ativo e suporte desligado. A base é 0,20 mm e o G-code confirma alturas variáveis de cerca de 0,12 a 0,20 mm. A primeira face foi aprovada pelo usuário. A segunda face e os pinos devem ser conferidos separadamente. Para repetir, mantenha a escala e verifique a contagem dos pinos na prévia.

## Dispenser de pilhas e impressão utilitária

Para o [dispenser AA/AAA](https://makerworld.com/en/models/735598#profileId-1650619), o objetivo era reduzir tempo em PLA Lite cinza no A1. Compare o perfil original e a variante na mesma X2D e confirme massa, tempo, orientação, encaixes e pontes. Evite usar a estimativa de uma máquina, bico ou mesa diferente como referência direta. O tempo final e a qualidade física desse dispenser não ficaram confirmados.

## Defeitos em balanços e pontes

Camadas abertas e fios localizados perto de um balanço ou teto de um rebaixo justificam inspeção da primeira camada suspensa. Compare a posição XY da extrusão com o apoio e a folga Z na prévia. Um suporte desenhado perto pode deixar a linha sem contato. Compare uma mudança por rodada, como orientação, suporte localizado ou velocidade de ponte. Registre se o problema aparece na mesma região e preserve as superfícies e dimensões funcionais. Fotos de marcas locais não isolam umidade, fluxo, temperatura ou raspar do bico.

## Interface PETG com peça de PLA

Na X2D testada, coloque a peça de PLA no bico principal e a interface de Voolt3D PETG HF no auxiliar. Para uma amostra, use folga Z superior de 0 mm, 2–3 camadas de interface e espaçamento de interface de 0 mm como ponto de partida. Verifique o contato sob os balanços, os materiais da interface e a folga inferior quando o suporte nasce sobre a peça. O ensaio documentou 220 °C para PLA e 240 °C para PETG, retração normal de 0,8 mm a 30 mm/s no principal e 2,0 mm a 20 mm/s no auxiliar, e 2,0 mm de retração na troca em cada bico. Houve fio de PETG antes de chegar à peça. Examine a saída da torre, retração, deslocamento e início da extrusão da primeira linha de interface, alterando uma variável por vez. Esses dados descrevem o ensaio. Para suporte do mesmo material preso na peça, teste +0,04 mm de folga Z em amostra e confirme na prévia se o ajuste atingiu o suporte normal ou a árvore.

## Calibrar por carretel e bico

Parta do preset instalado mais específico para máquina, bico, família e produto. Para eSUN PLA Basic, registre torre de temperatura e cupons de fluxo, retração, ponte e encaixe na orientação final. Há arquivos de calibração preparados para eSUN PLA Basic, Bambu PLA Lite e Voolt3D PLA Velvet. Um arquivo preparado não documenta um resultado físico. Refaça a faixa de vazão se mudar bico ou temperatura, e registre um limite abaixo da primeira perda de qualidade. Em materiais diferentes, como PETG HF, valide os ajustes do próprio produto e do bico. Para peças que sustentem carga ou fiquem sob calor, teste na condição de uso.

## Acabamento, resistência e custo

Em decoração curva, compare 0,16 mm fixo, 0,12 mm fixo e altura variável na faixa do preset. Confira degraus, relevo e costura na face visível. Em peças funcionais, preserve as superfícies de contato, a orientação das camadas em relação à carga e a geometria de furos. Faça um cupom físico para medir furos horizontais e encaixes críticos. Compare padrões e densidades de preenchimento conferindo o apoio da primeira camada de topo. Compare tempo e gramas por mesa fatiada. Informe também purga e torre quando houver dados medidos do G-code.

### Coroa de Natal em PLA Velvet verde

Na coroa de 20 cm, a impressão de 0,20 mm apresentou degraus nas pontas, lacunas e cordões em topos estreitos e fios entre folhas. A revisão em Voolt3D PLA Velvet Verde usou 0,16 mm, 12 mm³/s, Arachne, 3 paredes, 5% de preenchimento, topo concêntrico a 65 mm/s e suporte desligado. O G-code estimou 5h28min34s e 87,58 g. A revisão mudou vários parâmetros, e seu acabamento físico ainda ficou sem confirmação. Para diagnosticar, compare uma mudança por vez no mesmo relevo.

### Primeira camada de estêncil em PETG

Um estêncil plano em PETG levantou da mesa. A revisão no auxiliar da X2D usou o preset Generic PETG e reduziu o contorno da primeira camada de 50 para 20 mm/s e o preenchimento inicial de 105 para 35 mm/s. O projeto da revisão confirma os valores, e o relato de execução acompanha a peça até 17%. Para outro trabalho, limpe a placa, confirme o bico, observe a primeira camada e valide a aderência em uma amostra.

### Bailarina em duas partes

A bailarina de 123 mm dividida em duas partes com pino usa PLA Velvet Marrom, 0,16 mm, 12 mm³/s, 3 paredes e 5% de preenchimento. O G-code final estimou 3h23min51s e 29,59 g. A impressão chegou ao fim segundo o registro anterior. O encaixe e o acabamento da emenda ficaram sem verificação física. Compare esse corte com a peça inteira em pé em função de remoção de suporte, aparência e tolerância do pino.

## Porta-velas altos em mesas separadas

Com os dois porta-velas na mesma mesa da X2D, o Bambu Studio 2.9.2.65 recusou o modo **Por objeto** em dois arranjos, central e diagonal. O menor tinha 166 mm e o perfil usado indicava 133 mm de folga até a tampa para essa validação. Esse valor pertence ao perfil testado. Antes de escolher a ordem, confira no Studio a folga XY do cabeçote, a altura disponível e a prévia completa de cada objeto. Se o Studio acusar colisão, divida em mesas ou avalie **Por camada**, conforme o objetivo. [Validação do Bambu Studio](https://github.com/bambulab/BambuStudio/blob/master/src/libslic3r/Print.cpp).

No fatiamento individual enviado do menor, com encaixe de 21 × 28 mm, a prévia confirmou 830 camadas a 0,20 mm, PLA Lite cinza no A1 e bico principal de 0,4 mm. O Studio estimou 3h30min e 65,51 g. A impressora chegou ao referenciamento do cabeçote. O porta-velas maior ficou preparado em outra mesa. O acabamento e o encaixe físico ainda precisam de confirmação.

## SUNLU High Speed PLA Marble Oreo

O Benchy da X2D em PLA Marble Oreo saiu com bom acabamento segundo o usuário. A placa fatiada registra 0,20 mm, bico principal de 0,4 mm, 210 °C no bico, PEI texturizada a 60 °C na primeira camada e 55 °C nas demais, limite de 10 mm³/s e AMS A4 no ensaio. O Studio estimou 47min16s e 11,67 g. Use esses ajustes como referência para esse produto e repita a amostra se trocar de bico, placa ou lote. Consulte a faixa da [ficha do fabricante](https://www.sunlu.com/products/high-speed-pla-marble-filament) antes de testar maior vazão.

O SUNLU PLA Matte Grey da outra embalagem tem indicação de mesa de 50–60 °C. O preset local do Matte Grey usa 210 °C na primeira camada, 215 °C nas demais, PEI a 60/55 °C e limite de 11 mm³/s como ponto de partida. O rolo ainda não estava instalado quando foi apresentado. Registre o primeiro teste físico separadamente.

## Sculta

Use `sculta_model` para criar peças em milímetros com Sculta-Pipe ou editar STLs fechados. Informe caminhos de entrada explícitos e um novo caminho de saída. Confira as dimensões e a topologia no retorno antes de abrir o STL no Bambu Studio. [Instalação e exemplos](SETUP.md#sculta).

## Topos arredondados

Use topo e subtopo concêntricos com “Apenas uma parede nas superfícies superiores” em “Não aplicado”. Confira as trajetórias na prévia. Em uma figura de 120 mm com boné, PLA Lite cinza, bico de 0,4 mm e camadas de 0,16 mm, variar apenas o subtopo de monotônico para concêntrico manteve 75,14 g e mudou a previsão de 3h09min17s para 3h09min16s. Os movimentos de perímetros e superfície nos últimos 4 mm mantiveram as mesmas coordenadas. Essa preferência ainda não tem comparação física de acabamento.
