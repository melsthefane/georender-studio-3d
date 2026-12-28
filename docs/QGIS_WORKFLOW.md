# Fluxo QGIS → GeoRender Studio 3D

1. No QGIS, prepare o recorte do MDE. Exporte como GeoTIFF, uma banda numérica de elevação em metros, com SRC definido. Prefira SIRGAS 2000 / UTM da zona do projeto.
2. Exporte o mapa temático como GeoTIFF RGB/RGBA, ou imagem PNG/JPEG do mapa sem margens, título, legenda ou moldura, acompanhada do world file (PGW/JGW/WLD). Confirme se o arquivo é realmente o da imagem que será usada. Registre o código EPSG do mapa.
3. No GeoRender, carregue o MDE, a textura e, para PNG/JPEG, o world file e o EPSG da textura. Não marque correspondência de extensão se o arquivo já tem registro real. Escolha vizinho mais próximo para categorias e bilinear para imagens contínuas.
4. Para cada camada vetorial, exporte no QGIS em GeoJSON, SRC EPSG:4326, coordenadas longitude/latitude (RFC 7946). Use o modo RFC 7946, quando disponível; não use um GeoJSON com SRC legado projetado. Recomenda-se recortar e simplificar a camada antes de exportar.
5. Processe o terreno e adicione os GeoJSON em Camadas vetoriais. Ajuste cor, visibilidade e opacidade. Compare a vista norte-acima com o QGIS antes de exportar.
6. Escolha o estilo de mapa e exporte a imagem final. A resolução de saída não altera a resolução das análises ou malha de prévia.

A versão 0.5 não trata world files rotacionados, não corrige datum vertical e não abre SHP/GeoPackage/KML diretamente. Use o QGIS para conversão e análise científica em resolução original. A sobreposição 3D é rasterizada na grade de prévia e não representa extrusão ou uma análise de precisão legal.

## QGIS 3.36: passo a passo

Na tela principal, clique com o botão direito no MDE → Exportar → Salvar como → Dados brutos → GeoTIFF. Preserve a resolução nativa e NoData. Para a textura de uma camada raster, escolha Imagem renderizada, mesmo SRC e extensão. Para múltiplas camadas, use um layout contendo apenas o mapa, sem margens, rotação, título ou legenda; configure o mapa de referência e gere PNG + world file. Não redimensione o PNG depois. Informe o EPSG do mapa no GeoRender. 150 mm a 600 DPI corresponde a cerca de 3543 pixels. Prefira 3000–4000 pixels na maior dimensão, respeitando 25 MP e 100 MB. DPI não aumenta a resolução real do MDE.

O GeoRender Connector experimental exporta os rasters na mesma grade e gera georender_metadata.json com extensão, SRC e resolução. Instale o ZIP do artefato GitHub Actions pelo gerenciador de complementos do QGIS. A suavização visual WebGL não modifica os dados analíticos.
