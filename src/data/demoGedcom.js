/**
 * Arbre de démonstration fictif pour tester GedAtlas sans fichier GEDCOM personnel.
 */
export const DEMO_GEDCOM_STRING = `0 HEAD
1 SOUR GedAtlas Demo
1 GEDC
2 VERS 5.5.1
2 FORM LINEAGE-LINKED
1 CHAR UTF-8
0 @I1@ INDI
1 NAME Camille /Moreau/
2 GIVN Camille
2 SURN Moreau
1 SEX F
1 BIRT
2 DATE 14 MAY 1982
2 PLAC Lyon, Rhône, France
1 OCCU Architecte
1 FAMC @F1@
0 @I2@ INDI
1 NAME Henri /Moreau/
2 GIVN Henri
2 SURN Moreau
1 SEX M
1 BIRT
2 DATE 03 NOV 1954
2 PLAC Bordeaux, Gironde, France
1 OCCU Ingénieur naval
1 FAMS @F1@
1 FAMC @F2@
0 @I3@ INDI
1 NAME Claire /Delacroix/
2 GIVN Claire
2 SURN Delacroix
1 SEX F
1 BIRT
2 DATE 22 AUG 1956
2 PLAC Toulouse, Haute-Garonne, France
1 OCCU Professeure de lettres
1 FAMS @F1@
1 FAMC @F3@
0 @I4@ INDI
1 NAME Louis /Moreau/
2 GIVN Louis
2 SURN Moreau
1 SEX M
1 BIRT
2 DATE 11 JAN 1924
2 PLAC Nantes, Loire-Atlantique, France
1 DEAT
2 DATE 18 SEP 1998
2 PLAC Bordeaux, Gironde, France
1 OCCU Charpentier de marine
1 NOTE A travaillé aux chantiers navals de Nantes puis de Bordeaux.
1 FAMS @F2@
0 @I5@ INDI
1 NAME Madeleine /Rousseau/
2 GIVN Madeleine
2 SURN Rousseau
1 SEX F
1 BIRT
2 DATE 29 MAR 1927
2 PLAC La Rochelle, Charente-Maritime, France
1 DEAT
2 DATE 04 DEC 2005
2 PLAC Bordeaux, Gironde, France
1 OCCU Couturière
1 FAMS @F2@
0 @I6@ INDI
1 NAME Jean /Delacroix/
2 GIVN Jean
2 SURN Delacroix
1 SEX M
1 BIRT
2 DATE 07 JUL 1926
2 PLAC Albi, Tarn, France
1 DEAT
2 DATE 12 FEB 1991
2 PLAC Toulouse, Haute-Garonne, France
1 OCCU Horloger
1 FAMS @F3@
0 @I7@ INDI
1 NAME Suzanne /Vidal/
2 GIVN Suzanne
2 SURN Vidal
1 SEX F
1 BIRT
2 DATE 19 OCT 1929
2 PLAC Carcassonne, Aude, France
1 DEAT
2 DATE 25 JUN 2012
2 PLAC Toulouse, Haute-Garonne, France
1 OCCU Institutrice
1 FAMS @F3@
0 @F1@ FAM
1 HUSB @I2@
1 WIFE @I3@
1 CHIL @I1@
1 MARR
2 DATE 12 JUN 1979
2 PLAC Toulouse, Haute-Garonne, France
0 @F2@ FAM
1 HUSB @I4@
1 WIFE @I5@
1 CHIL @I2@
1 MARR
2 DATE 20 APR 1950
2 PLAC Nantes, Loire-Atlantique, France
0 @F3@ FAM
1 HUSB @I6@
1 WIFE @I7@
1 CHIL @I3@
1 MARR
2 DATE 15 SEP 1952
2 PLAC Albi, Tarn, France
0 TRLR`;
