#include "Core/G90Roster.h"
#include <initializer_list>

static FG90PlayerRec Make(const TCHAR* Pos, int32 Num, const TCHAR* Name, int32 Spd, int32 Acc, int32 Agi, int32 Str, int32 Awr, int32 Skill)
{
	FG90PlayerRec R;
	R.Pos = Pos;
	R.Num = Num;
	R.Name = Name;
	R.Spd = Spd;
	R.Acc = Acc;
	R.Agi = Agi;
	R.Str = Str;
	R.Awr = Awr;
	R.Skill = Skill;
	return R;
}

static FG90OffPlay Off(const TCHAR* Id, const TCHAR* Name, const TCHAR* Form, EG90PlayKind Kind, int32 Hole, int32 Drop, bool bPA, std::initializer_list<EG90Route> Routes)
{
	FG90OffPlay P;
	P.Id = Id;
	P.Name = Name;
	P.Form = Form;
	P.Kind = Kind;
	P.Hole = Hole;
	P.Drop = Drop;
	P.bPlayAction = bPA;
	P.Routes = Routes;
	return P;
}

static FG90DefPlay Def(const TCHAR* Id, const TCHAR* Name, const TCHAR* Form, int32 Cover, bool bBlitz)
{
	FG90DefPlay P;
	P.Id = Id;
	P.Name = Name;
	P.Form = Form;
	P.Cover = Cover;
	P.bBlitz = bBlitz;
	return P;
}

FG90TeamInfo UG90Roster::Team(EG90TeamId Id)
{
	FG90TeamInfo T;
	T.Id = Id;
	if (Id == EG90TeamId::SF)
	{
		T.City = TEXT("San Francisco");
		T.Name = TEXT("49ers");
		T.Abbr = TEXT("SF");
		T.Coach = TEXT("George Seifert");
		T.Record = TEXT("14-2");
		T.Home = TEXT("Candlestick Park");
		T.Primary = FLinearColor(0.667f, 0.0f, 0.0f);
		T.Secondary = FLinearColor(0.702f, 0.600f, 0.365f);
		T.Helmet = FLinearColor(0.773f, 0.647f, 0.447f);
		T.Number = FLinearColor(0.957f, 0.945f, 0.918f);
		T.Road = FLinearColor(0.957f, 0.945f, 0.918f);
		T.RoadNumber = FLinearColor(0.667f, 0.0f, 0.0f);
		T.Pants = FLinearColor(0.776f, 0.706f, 0.541f);
		T.Socks = FLinearColor(0.667f, 0.0f, 0.0f);
	}
	else
	{
		T.City = TEXT("Denver");
		T.Name = TEXT("Broncos");
		T.Abbr = TEXT("DEN");
		T.Coach = TEXT("Dan Reeves");
		T.Record = TEXT("5-11");
		T.Home = TEXT("Mile High Stadium");
		T.Primary = FLinearColor(0.984f, 0.310f, 0.078f);
		T.Secondary = FLinearColor(0.0f, 0.133f, 0.267f);
		T.Helmet = FLinearColor(0.039f, 0.192f, 0.380f);
		T.Number = FLinearColor(0.957f, 0.945f, 0.918f);
		T.Road = FLinearColor(0.957f, 0.945f, 0.918f);
		T.RoadNumber = FLinearColor(0.984f, 0.310f, 0.078f);
		T.Pants = FLinearColor(0.949f, 0.949f, 0.949f);
		T.Socks = FLinearColor(0.039f, 0.192f, 0.380f);
	}
	return T;
}

const TArray<FG90PlayerRec>& UG90Roster::Roster(EG90TeamId Id)
{
	static TArray<FG90PlayerRec> SF = {
		Make(TEXT("QB"), 16, TEXT("Joe Montana"), 62, 70, 68, 60, 99, 97),
		Make(TEXT("QB"), 8, TEXT("Steve Young"), 86, 88, 74, 82, 84, 88),
		Make(TEXT("RB"), 33, TEXT("Roger Craig"), 84, 82, 86, 80, 90, 84),
		Make(TEXT("RB"), 35, TEXT("Dexter Carter"), 92, 90, 94, 70, 74, 78),
		Make(TEXT("RB"), 23, TEXT("Spencer Tillman"), 86, 84, 84, 74, 76, 76),
		Make(TEXT("RB"), 24, TEXT("Harry Sydney"), 74, 72, 70, 82, 80, 74),
		Make(TEXT("FB"), 44, TEXT("Tom Rathman"), 72, 70, 68, 90, 90, 86),
		Make(TEXT("FB"), 30, TEXT("Keith Henderson"), 76, 74, 72, 84, 70, 72),
		Make(TEXT("WR"), 80, TEXT("Jerry Rice"), 94, 93, 92, 78, 98, 99),
		Make(TEXT("WR"), 82, TEXT("John Taylor"), 93, 92, 90, 72, 90, 92),
		Make(TEXT("WR"), 88, TEXT("Mike Sherrard"), 88, 86, 84, 74, 78, 80),
		Make(TEXT("WR"), 85, TEXT("Mike Wilson"), 82, 80, 78, 76, 80, 78),
		Make(TEXT("WR"), 83, TEXT("Ron Lewis"), 84, 82, 80, 70, 70, 72),
		Make(TEXT("TE"), 84, TEXT("Brent Jones"), 78, 76, 74, 82, 90, 90),
		Make(TEXT("TE"), 81, TEXT("Jamie Williams"), 70, 68, 66, 84, 78, 76),
		Make(TEXT("TE"), 89, TEXT("Wesley Walls"), 74, 72, 70, 82, 74, 74),
		Make(TEXT("OT"), 77, TEXT("Bubba Paris"), 52, 50, 48, 92, 86, 88),
		Make(TEXT("OT"), 74, TEXT("Steve Wallace"), 58, 56, 54, 88, 86, 88),
		Make(TEXT("OT"), 79, TEXT("Harris Barton"), 56, 54, 52, 90, 88, 90),
		Make(TEXT("OT"), 72, TEXT("Frank Pollack"), 54, 52, 50, 86, 72, 74),
		Make(TEXT("OT"), 63, TEXT("Ricky Siglar"), 52, 50, 48, 88, 70, 72),
		Make(TEXT("OG"), 62, TEXT("Guy McIntyre"), 54, 52, 50, 94, 92, 93),
		Make(TEXT("C"), 61, TEXT("Jesse Sapolu"), 52, 50, 48, 90, 90, 90),
		Make(TEXT("C"), 60, TEXT("Chuck Thomas"), 50, 48, 46, 88, 78, 78),
		Make(TEXT("DE"), 94, TEXT("Charles Haley"), 86, 88, 84, 86, 94, 96),
		Make(TEXT("DE"), 78, TEXT("Pierce Holt"), 68, 70, 64, 90, 86, 84),
		Make(TEXT("DE"), 75, TEXT("Kevin Fagan"), 70, 72, 66, 86, 86, 86),
		Make(TEXT("DE"), 96, TEXT("Dennis Brown"), 72, 70, 66, 84, 72, 72),
		Make(TEXT("DE"), 91, TEXT("Larry Roberts"), 70, 68, 64, 84, 74, 74),
		Make(TEXT("DE"), 57, TEXT("Martin Harrison"), 66, 64, 60, 86, 66, 66),
		Make(TEXT("DT"), 95, TEXT("Michael Carter"), 58, 56, 52, 92, 86, 84),
		Make(TEXT("DT"), 64, TEXT("Jim Burt"), 54, 52, 48, 90, 82, 80),
		Make(TEXT("DT"), 67, TEXT("Pete Kugler"), 56, 54, 50, 86, 76, 74),
		Make(TEXT("DT"), 76, TEXT("Fred Smerlas"), 50, 48, 44, 90, 84, 80),
		Make(TEXT("LB"), 53, TEXT("Bill Romanowski"), 78, 76, 74, 86, 88, 86),
		Make(TEXT("LB"), 54, TEXT("Matt Millen"), 64, 62, 58, 90, 88, 84),
		Make(TEXT("LB"), 59, TEXT("Keith DeLong"), 74, 72, 70, 84, 82, 82),
		Make(TEXT("LB"), 58, TEXT("Keena Turner"), 80, 78, 76, 78, 86, 82),
		Make(TEXT("LB"), 50, TEXT("LeRoy Etienne"), 74, 72, 70, 82, 72, 72),
		Make(TEXT("LB"), 55, TEXT("Jim Fahnhorst"), 68, 66, 62, 82, 74, 72),
		Make(TEXT("LB"), 99, TEXT("Michael Walter"), 70, 68, 64, 84, 80, 78),
		Make(TEXT("CB"), 26, TEXT("Darryl Pollard"), 88, 86, 86, 70, 84, 84),
		Make(TEXT("CB"), 29, TEXT("Don Griffin"), 90, 88, 88, 68, 86, 86),
		Make(TEXT("CB"), 21, TEXT("Eric Wright"), 84, 82, 82, 70, 86, 82),
		Make(TEXT("CB"), 25, TEXT("Eric Davis"), 90, 88, 86, 68, 74, 76),
		Make(TEXT("CB"), 45, TEXT("Kevin Lewis"), 86, 84, 84, 66, 70, 72),
		Make(TEXT("S"), 42, TEXT("Ronnie Lott"), 84, 82, 80, 88, 98, 94),
		Make(TEXT("S"), 31, TEXT("Chet Brooks"), 82, 80, 78, 80, 80, 80),
		Make(TEXT("S"), 43, TEXT("Dave Waymer"), 80, 78, 76, 78, 84, 82),
		Make(TEXT("S"), 40, TEXT("Johnnie Jackson"), 82, 80, 78, 78, 76, 76),
		Make(TEXT("S"), 38, TEXT("Greg Cox"), 76, 74, 72, 80, 72, 72),
		Make(TEXT("S"), 28, TEXT("Bruce Plummer"), 80, 78, 76, 74, 66, 66),
		Make(TEXT("K"), 6, TEXT("Mike Cofer"), 60, 58, 56, 70, 84, 86),
		Make(TEXT("P"), 9, TEXT("Barry Helton"), 62, 60, 58, 68, 80, 80)
	};
	static TArray<FG90PlayerRec> DEN = {
		Make(TEXT("QB"), 7, TEXT("John Elway"), 78, 80, 76, 82, 94, 98),
		Make(TEXT("QB"), 8, TEXT("Gary Kubiak"), 58, 56, 54, 60, 78, 74),
		Make(TEXT("RB"), 26, TEXT("Bobby Humphrey"), 90, 90, 88, 80, 86, 88),
		Make(TEXT("RB"), 32, TEXT("Melvin Bratton"), 78, 76, 74, 82, 76, 76),
		Make(TEXT("RB"), 31, TEXT("Kerry Porter"), 84, 82, 80, 78, 74, 74),
		Make(TEXT("RB"), 35, TEXT("Blake Ezor"), 86, 84, 82, 74, 70, 72),
		Make(TEXT("RB"), 23, TEXT("Sammy Winder"), 76, 74, 72, 80, 80, 76),
		Make(TEXT("FB"), 30, TEXT("Steve Sewell"), 78, 76, 74, 82, 82, 80),
		Make(TEXT("WR"), 80, TEXT("Mark Jackson"), 86, 84, 82, 76, 86, 86),
		Make(TEXT("WR"), 82, TEXT("Vance Johnson"), 90, 88, 86, 74, 86, 86),
		Make(TEXT("WR"), 84, TEXT("Ricky Nattiel"), 91, 90, 88, 72, 80, 82),
		Make(TEXT("WR"), 83, TEXT("Mike Young"), 84, 82, 80, 74, 76, 76),
		Make(TEXT("WR"), 85, TEXT("Tim Stallworth"), 84, 82, 80, 70, 64, 66),
		Make(TEXT("TE"), 88, TEXT("Clarence Kay"), 70, 68, 64, 86, 82, 78),
		Make(TEXT("TE"), 89, TEXT("Orson Mobley"), 68, 66, 62, 86, 78, 74),
		Make(TEXT("TE"), 81, TEXT("Shannon Sharpe"), 82, 80, 80, 76, 78, 80),
		Make(TEXT("TE"), 93, TEXT("Ronnie Haliburton"), 72, 70, 68, 80, 68, 68),
		Make(TEXT("TE"), 86, TEXT("Chris Verhulst"), 70, 68, 64, 80, 70, 70),
		Make(TEXT("OT"), 60, TEXT("Gerald Perry"), 54, 52, 50, 90, 84, 84),
		Make(TEXT("OT"), 76, TEXT("Ken Lanier"), 52, 50, 48, 90, 86, 86),
		Make(TEXT("OT"), 69, TEXT("Darrell Hamilton"), 54, 52, 50, 86, 78, 78),
		Make(TEXT("OT"), 66, TEXT("Jim Juriga"), 52, 50, 48, 88, 80, 80),
		Make(TEXT("OG"), 67, TEXT("Doug Widell"), 52, 50, 48, 90, 84, 84),
		Make(TEXT("OG"), 62, TEXT("Jeff Davidson"), 54, 52, 50, 86, 74, 74),
		Make(TEXT("OG"), 63, TEXT("Sean Farrell"), 50, 48, 46, 86, 78, 76),
		Make(TEXT("OG"), 64, TEXT("Scott Beavers"), 52, 50, 48, 84, 66, 66),
		Make(TEXT("C"), 72, TEXT("Keith Kartz"), 50, 48, 46, 88, 84, 84),
		Make(TEXT("C"), 79, TEXT("Dave Widell"), 50, 48, 46, 86, 76, 76),
		Make(TEXT("DE"), 73, TEXT("Simon Fletcher"), 80, 82, 76, 84, 90, 92),
		Make(TEXT("DE"), 91, TEXT("Warren Powers"), 72, 70, 66, 86, 80, 80),
		Make(TEXT("DE"), 90, TEXT("Ron Holmes"), 70, 68, 64, 86, 82, 80),
		Make(TEXT("DE"), 94, TEXT("Jim Szymanski"), 70, 68, 64, 84, 74, 74),
		Make(TEXT("DE"), 61, TEXT("Andre Townsend"), 68, 66, 62, 86, 78, 76),
		Make(TEXT("DE"), 96, TEXT("Jake McCullough"), 70, 68, 64, 82, 68, 68),
		Make(TEXT("DT"), 71, TEXT("Greg Kragen"), 58, 56, 52, 90, 86, 84),
		Make(TEXT("DT"), 99, TEXT("David Galloway"), 56, 54, 50, 88, 76, 74),
		Make(TEXT("LB"), 77, TEXT("Karl Mecklenburg"), 74, 72, 70, 88, 94, 90),
		Make(TEXT("LB"), 56, TEXT("Michael Brooks"), 76, 74, 72, 84, 84, 82),
		Make(TEXT("LB"), 51, TEXT("Marc Munford"), 74, 72, 70, 82, 80, 78),
		Make(TEXT("LB"), 59, TEXT("Tim Lucas"), 72, 70, 68, 82, 76, 76),
		Make(TEXT("LB"), 55, TEXT("Rick Dennison"), 66, 64, 60, 82, 80, 76),
		Make(TEXT("LB"), 57, TEXT("Ty Allert"), 70, 68, 64, 80, 72, 70),
		Make(TEXT("LB"), 58, TEXT("Scott Curtis"), 72, 70, 66, 80, 72, 70),
		Make(TEXT("LB"), 52, TEXT("Jeff Mills"), 74, 72, 70, 78, 66, 66),
		Make(TEXT("LB"), 53, TEXT("Anthony Thompson"), 72, 70, 66, 80, 70, 70),
		Make(TEXT("LB"), 95, TEXT("Jeroy Robinson"), 74, 72, 68, 78, 66, 66),
		Make(TEXT("CB"), 48, TEXT("Randy Robbins"), 86, 84, 84, 72, 82, 80),
		Make(TEXT("CB"), 24, TEXT("Wymon Henderson"), 86, 84, 82, 70, 82, 82),
		Make(TEXT("CB"), 28, TEXT("Elliot Smith"), 88, 86, 84, 68, 74, 74),
		Make(TEXT("CB"), 20, TEXT("Kevin Clark"), 84, 82, 80, 68, 70, 70),
		Make(TEXT("CB"), 21, TEXT("Le-Lo Lang"), 88, 86, 86, 66, 68, 70),
		Make(TEXT("S"), 27, TEXT("Steve Atwater"), 86, 84, 80, 92, 90, 92),
		Make(TEXT("S"), 49, TEXT("Dennis Smith"), 82, 80, 78, 86, 92, 90),
		Make(TEXT("S"), 34, TEXT("Tyrone Braxton"), 84, 82, 80, 76, 76, 76),
		Make(TEXT("S"), 22, TEXT("Alton Montgomery"), 84, 82, 80, 76, 74, 74),
		Make(TEXT("S"), 25, TEXT("Kip Corrington"), 82, 80, 78, 74, 74, 74),
		Make(TEXT("S"), 38, TEXT("Bruce Plummer"), 80, 78, 76, 74, 66, 66),
		Make(TEXT("K"), 9, TEXT("David Treadwell"), 58, 56, 54, 68, 86, 88),
		Make(TEXT("P"), 2, TEXT("Mike Horan"), 60, 58, 56, 66, 84, 84)
	};
	return Id == EG90TeamId::SF ? SF : DEN;
}

const FG90PlayerRec* UG90Roster::Find(EG90TeamId Id, int32 Num)
{
	for (const FG90PlayerRec& P : Roster(Id))
	{
		if (P.Num == Num)
		{
			return &P;
		}
	}
	return nullptr;
}

int32 UG90Roster::StarterNum(EG90TeamId Id, EG90Role Role)
{
	if (Id == EG90TeamId::SF)
	{
		switch (Role)
		{
		case EG90Role::QB: return 16;
		case EG90Role::RB: return 33;
		case EG90Role::FB: return 44;
		case EG90Role::WR1: return 80;
		case EG90Role::WR2: return 82;
		case EG90Role::TE: return 84;
		case EG90Role::OL0: return 77;
		case EG90Role::OL1: return 62;
		case EG90Role::OL2: return 61;
		case EG90Role::OL3: return 79;
		case EG90Role::OL4: return 74;
		case EG90Role::DL0: return 78;
		case EG90Role::DL1: return 95;
		case EG90Role::DL2: return 75;
		case EG90Role::LB0: return 94;
		case EG90Role::LB1: return 54;
		case EG90Role::LB2: return 59;
		case EG90Role::LB3: return 53;
		case EG90Role::DB0: return 26;
		case EG90Role::DB1: return 29;
		case EG90Role::DB2: return 31;
		case EG90Role::DB3: return 42;
		case EG90Role::K: return 6;
		case EG90Role::KR: return 35;
		default: return 16;
		}
	}
	switch (Role)
	{
	case EG90Role::QB: return 7;
	case EG90Role::RB: return 26;
	case EG90Role::FB: return 30;
	case EG90Role::WR1: return 80;
	case EG90Role::WR2: return 82;
	case EG90Role::TE: return 88;
	case EG90Role::OL0: return 60;
	case EG90Role::OL1: return 67;
	case EG90Role::OL2: return 72;
	case EG90Role::OL3: return 66;
	case EG90Role::OL4: return 76;
	case EG90Role::DL0: return 91;
	case EG90Role::DL1: return 71;
	case EG90Role::DL2: return 90;
	case EG90Role::LB0: return 73;
	case EG90Role::LB1: return 77;
	case EG90Role::LB2: return 51;
	case EG90Role::LB3: return 56;
	case EG90Role::DB0: return 48;
	case EG90Role::DB1: return 24;
	case EG90Role::DB2: return 49;
	case EG90Role::DB3: return 27;
	case EG90Role::K: return 9;
	case EG90Role::KR: return 26;
	default: return 7;
	}
}

const TArray<FG90OffPlay>& UG90Roster::OffensePlays()
{
	static TArray<FG90OffPlay> Plays = {
		Off(TEXT("dive"), TEXT("HB Dive"), TEXT("I-Form"), EG90PlayKind::Run, 0, 0, false, {}),
		Off(TEXT("toss"), TEXT("Toss Sweep"), TEXT("I-Form"), EG90PlayKind::Run, 1, 0, false, {}),
		Off(TEXT("counter"), TEXT("FB Counter"), TEXT("I-Form"), EG90PlayKind::Run, -1, 0, false, {}),
		Off(TEXT("slants"), TEXT("Quick Slants"), TEXT("Shotgun"), EG90PlayKind::Pass, 0, 3, false, {EG90Route::Slant, EG90Route::Slant, EG90Route::Flat, EG90Route::Hitch}),
		Off(TEXT("verts"), TEXT("Four Verticals"), TEXT("Shotgun"), EG90PlayKind::Pass, 0, 5, false, {EG90Route::Go, EG90Route::Go, EG90Route::Seam, EG90Route::Go}),
		Off(TEXT("curl"), TEXT("Curl Flat"), TEXT("I-Form"), EG90PlayKind::Pass, 0, 5, false, {EG90Route::Curl, EG90Route::Flat, EG90Route::Out, EG90Route::Curl}),
		Off(TEXT("post"), TEXT("Post Corner"), TEXT("Shotgun"), EG90PlayKind::Pass, 0, 7, false, {EG90Route::Post, EG90Route::Corner, EG90Route::Drag, EG90Route::Seam}),
		Off(TEXT("pa"), TEXT("Play Action Boot"), TEXT("I-Form"), EG90PlayKind::Pass, 0, 5, true, {EG90Route::Corner, EG90Route::Flat, EG90Route::Drag, EG90Route::Out})
	};
	return Plays;
}

const TArray<FG90DefPlay>& UG90Roster::DefensePlays()
{
	static TArray<FG90DefPlay> Plays = {
		Def(TEXT("c3"), TEXT("Cover 3"), TEXT("4-3"), 3, false),
		Def(TEXT("c2"), TEXT("Cover 2"), TEXT("4-3"), 2, false),
		Def(TEXT("nick"), TEXT("Nickel Zone"), TEXT("Nickel"), 3, false),
		Def(TEXT("blz"), TEXT("Zone Blitz"), TEXT("4-3"), 2, true),
		Def(TEXT("man"), TEXT("Man Press"), TEXT("Nickel"), 1, false),
		Def(TEXT("gl"), TEXT("Goal Line"), TEXT("Goal Line"), 1, true)
	};
	return Plays;
}

const FG90OffPlay* UG90Roster::FindOff(FName Id)
{
	for (const FG90OffPlay& P : OffensePlays())
	{
		if (P.Id == Id) return &P;
	}
	return nullptr;
}

const FG90DefPlay* UG90Roster::FindDef(FName Id)
{
	for (const FG90DefPlay& P : DefensePlays())
	{
		if (P.Id == Id) return &P;
	}
	return nullptr;
}
