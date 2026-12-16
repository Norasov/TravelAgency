using TravelAgency.Application.Features.Countries;
using TravelAgency.Application.Features.Destinations;
using TravelAgency.Application.Features.ExtraServices;
using TravelAgency.Application.Features.Hotels;
using TravelAgency.Application.Features.MealPlans;
using TravelAgency.Application.Features.RoomTypes;

namespace TravelAgency.Application.Abstractions.Services;

public interface ICountryService : ICrudService<CountryListItemDto, CountryDto, CreateCountryDto, UpdateCountryDto>;

public interface IDestinationService : ICrudService<DestinationListItemDto, DestinationDto, CreateDestinationDto, UpdateDestinationDto>;

public interface IHotelService : ICrudService<HotelListItemDto, HotelDto, CreateHotelDto, UpdateHotelDto>;

public interface IRoomTypeService : ICrudService<RoomTypeListItemDto, RoomTypeDto, CreateRoomTypeDto, UpdateRoomTypeDto>;

public interface IMealPlanService : ICrudService<MealPlanListItemDto, MealPlanDto, CreateMealPlanDto, UpdateMealPlanDto>;

public interface IExtraServiceService : ICrudService<ExtraServiceListItemDto, ExtraServiceDto, CreateExtraServiceDto, UpdateExtraServiceDto>;
