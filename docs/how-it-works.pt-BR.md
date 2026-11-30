# Como funciona

Guia de estudo: o que cada parte faz, por que foi feita assim e o que perguntariam numa entrevista sobre ela.

## 1. O problema

Sistema brasileiro valida o que recebe: CPF e CNPJ têm dígito verificador, código Pix tem CRC, telefone
precisa de DDD que existe. Dado de teste que ignora isso para na validação e não testa nada. Copiar CPF
de gente real para fixture é pior ainda (LGPD). O `arremedo` gera valores que passam nessas regras e
mantém coerência entre eles: num registro de pessoa, a região fiscal do CPF, o DDD e o CEP apontam para
o mesmo estado.

## 2. Aleatoriedade reproduzível (`src/random.ts`)

- A seed (texto) vira quatro inteiros de 32 bits com o hash **cyrb128**; esses inteiros são o estado
  do gerador **sfc32**.
- Só operações inteiras de 32 bits (`Math.imul`, `>>>`, `| 0`), então a sequência é igual em qualquer
  motor JavaScript. Um teste "golden" fixa uma saída e o CI roda em Node 20 e 22.
- O ESLint proíbe `Math.random`: todo sorteio passa pelo `Random`, senão a seed deixaria de reproduzir
  a execução.
- Sem `--seed`, a seed vem de `crypto.randomBytes` e é impressa no stderr, para dar para repetir.

Pergunta de entrevista: *por que não `Math.random`?* Não aceita seed, e cada motor implementa de um
jeito. *sfc32 serve para gerar segredo?* Não, ele não é criptográfico. Para dado de teste isso basta.

## 3. CPF (`src/br/cpf.ts`)

- 9 dígitos base + 2 verificadores. Cada verificador é um módulo 11: soma ponderada (pesos 10..2 para o
  primeiro, 11..2 para o segundo), resto `r`; dígito = `r < 2 ? 0 : 11 - r`.
- O **9º dígito é a região fiscal** que emitiu o CPF: 8 = SP, 7 = RJ/ES, 0 = RS etc. Com `--uf`, o
  gerador fixa esse dígito; o `check` diz de onde o CPF é.
- CPFs com todos os dígitos iguais (`111.111.111-11`) passam no cálculo, mas nunca são emitidos; o
  validador recusa.

## 4. CNPJ e o formato alfanumérico (`src/br/cnpj.ts`)

- 8 caracteres de raiz + 4 de filial (`0001` = matriz) + 2 verificadores.
- A partir de julho de 2026 a Receita emite CNPJ com letras nas 12 primeiras posições (IN RFB
  2.229/2024). Os verificadores continuam numéricos.
- O truque: o valor de cada caractere é **código ASCII − 48**. Dígito continua valendo ele mesmo, `A`
  vale 17, `Z` vale 42. Para CNPJ só com números, é exatamente o algoritmo antigo, então um único
  validador aceita os dois formatos.
- Vetor de teste oficial: `12.ABC.345/01DE-35`.

Pergunta de entrevista: *o que quebra no seu sistema com o CNPJ alfanumérico?* Coluna numérica, regex
`\d{14}`, cálculo com `char - '0'`, máscara de input que só aceita número.

## 5. Endereço e telefone (`src/br/regions.ts`, `address.ts`, `phone.ts`)

- Uma tabela por UF: faixas de prefixo de CEP (tabela pública dos Correios), DDDs em uso e três
  municípios reais. Um teste garante que as faixas cobrem 01000–99999 sem buraco nem sobreposição; foi
  esse teste que achou a faixa 78900–78999 de Rondônia, que faltava.
- O CEP bate com o estado, não necessariamente com a cidade (decisão registrada no ADR 0002).
- Celular: DDD + 9 dígitos começando com 9. Fixo: 8 dígitos começando com 2 a 5.

## 6. Pix (`src/br/pix.ts`, `brcode.ts`)

- Chaves no formato em que o diretório (DICT) guarda: CPF/CNPJ só caracteres, telefone `+55DDDNÚMERO`,
  e-mail minúsculo, chave aleatória (EVP) como UUID v4.
- **BR Code** é o "copia e cola": formato EMV, uma sequência de campos `ID(2) + TAMANHO(2) + VALOR`.
  Campo 26 leva `br.gov.bcb.pix` e a chave; 53 = `986` (real); 54 = valor (`12.34`, opcional); 58 =
  `BR`; 59 = nome (até 25); 60 = cidade (até 15); 62/05 = txid (`***` quando não há); e no fim `6304` +
  **CRC-16/CCITT-FALSE** calculado sobre tudo, incluindo o próprio `6304`.
- Nome e cidade perdem acento e viram maiúsculas (`São José dos Campos` → `SAO JOSE DOS CA`).
- Os testes conferem os mesmos campos que o `BrCode` do Vintém gera.

## 7. Registros, saída e CLI

- `person` e `company` compõem os geradores. A chave Pix da pessoa é um dos dados dela (CPF, e-mail,
  telefone) ou uma aleatória.
- Saída em text, JSON, NDJSON ou CSV. O CSV segue a RFC 4180 (aspas quando há vírgula, aspas ou quebra
  de linha) e achata objetos aninhados em `address.cep`.
- `-n` garante valores distintos na execução (por CPF/CNPJ nos registros). Se as opções deixam o espaço
  pequeno demais, a CLI desiste com uma mensagem clara em vez de entrar em loop.
- Erro de uso sai com código 2 e cita a opção; `check` sai com 1 quando o valor é inválido, o que
  permite usar em script de shell.

## 8. O que o dado não garante

Dígito verificador válido não quer dizer que o documento não existe. Qualquer CPF válido pode ser de
alguém, e não conhecemos faixa fictícia reservada de CPF nem de telefone. Por isso: e-mails só em domínios
reservados (`example.com`), nomes combinados de listas comuns, e o README avisa que é dado para teste.
